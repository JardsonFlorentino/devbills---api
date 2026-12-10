import prisma from "../config/prisma";

export function findOwnedBankAccount(id: string, userId: string) {
  return prisma.bankAccount.findUnique({ where: { id, userId }, select: { id: true } });
}

export async function listBankAccountsWithBalances(userId: string) {
  const accountsQuery = prisma.bankAccount.findMany({ where: { userId }, orderBy: { name: "asc" } });
  const sourcesQuery = prisma.transaction.groupBy({
    by: ["bankAccountId", "type", "isTransfer"],
    where: { userId, status: "paid", bankAccountId: { not: null } },
    _sum: { amount: true },
  });
  const destinationsQuery = prisma.transaction.groupBy({
    by: ["destinationBankAccountId"],
    where: { userId, status: "paid", isTransfer: true, destinationBankAccountId: { not: null } },
    _sum: { amount: true },
  });
  const [accounts, sources, destinations] = await prisma.$transaction(
    [accountsQuery, sourcesQuery, destinationsQuery],
    { isolationLevel: "RepeatableRead" },
  );

  const balances = new Map(accounts.map(account => [account.id, account.initialBalance]));
  for (const source of sources) {
    if (!source.bankAccountId) continue;
    const balance = balances.get(source.bankAccountId);
    if (balance === undefined) continue;
    const amount = source._sum.amount ?? 0;
    const direction = source.isTransfer || source.type === "expense" ? -1 : 1;
    balances.set(source.bankAccountId, balance + direction * amount);
  }
  for (const destination of destinations) {
    if (!destination.destinationBankAccountId) continue;
    const balance = balances.get(destination.destinationBankAccountId);
    if (balance === undefined) continue;
    balances.set(destination.destinationBankAccountId, balance + (destination._sum.amount ?? 0));
  }

  return accounts.map(account => ({ ...account, currentBalance: balances.get(account.id)! }));
}
