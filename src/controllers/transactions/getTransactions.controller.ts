import type { FastifyReply, FastifyRequest } from "fastify";
import { getTransactionsSchema } from "../../schemas/transaction.schema";
import prisma from "../../config/prisma";
import { transactionDateRange, utcMonth } from "../../services/transactionDates";




export const getTransactions = async (
    request: FastifyRequest,
    reply: FastifyReply,
): Promise<void> => {
    const userId = request.userId; // This should come from authenticated user context

     if (!userId) {
    reply.status(401).send({ message: "Unauthorized" });
    return;
  }

  const query = getTransactionsSchema.safeParse(request.query);
  if (!query.success) {
    reply.status(400).send({ error: query.error.issues[0].message });
    return;
  }
  const { month, year, bankAccountId, ...filters } = query.data;
  const start = month && year ? utcMonth(year, month) : undefined;
  const accountSelect = { id: true, name: true, type: true, color: true } as const;

  try {
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        ...filters,
        AND: [
          ...(start ? [transactionDateRange({ gte: start.toDate(), lt: start.add(1, "month").toDate() })] : []),
          ...(bankAccountId ? [{ OR: [{ bankAccountId }, { destinationBankAccountId: bankAccountId }] }] : []),
        ],
      },
      orderBy: { date: 'desc' },
      include: {
         bankAccount: { select: accountSelect },
         destinationBankAccount: { select: accountSelect },
         creditCard: { select: { id: true, name: true, brand: true, lastDigits: true, color: true } },
         category: {
          select: {
            color: true,
            name: true,
            type: true,
          }
         }
        },

    });

    reply.send(transactions);
  } catch (err) {
    request.log.error("Error fetching transactions: ");
    reply.status(500).send({ error: "Internal Server Error" });
  }
}

