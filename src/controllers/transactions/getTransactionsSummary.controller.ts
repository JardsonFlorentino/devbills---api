import type { FastifyReply, FastifyRequest } from "fastify";
import { getTransactionsSummarySchema } from "../../schemas/transaction.schema";
import prisma from "../../config/prisma";
import { CategorySummary } from "../../types/category.types";
import { TransactionType } from "../../generated/prisma/enums";
import { TransactionSummary } from "../../types/transaction.types";

import { transactionDateRange, utcMonth } from "../../services/transactionDates";
import { listBankAccountsWithBalances } from "../../services/bankAccount.service";

export const getTransactionsSummary = async (
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> => {
  const userId = request.userId; 

  if (!userId) {
    reply.status(401).send({ message: "Unauthorized" });
    return;
  }

  const query = getTransactionsSummarySchema.safeParse(request.query);
  if (!query.success) {
    reply.status(400).send({ message: "Valid month and year are required" });
    return;
  }
  const { month, year } = query.data;
  const start = utcMonth(year, month);
  const startDate = start.toDate();
  const nextMonth = start.add(1, "month").toDate();

  try {
    const [transactions, previousTransactions, bankAccounts] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          userId,
          isTransfer: false,
          ...transactionDateRange({ gte: startDate, lt: nextMonth }),
        },
        include: { category: true },
      }),
      prisma.transaction.findMany({
        where: {
          userId,
          status: "paid",
          isTransfer: false,
          ...transactionDateRange({ lt: startDate }),
        },
      }),
      listBankAccountsWithBalances(userId),
    ]);
    const totalBankBalance = bankAccounts.reduce((total, account) => total + account.currentBalance, 0);

    let totalExpenses = 0;
    let totalIncomes = 0;
    let pendingExpenses = 0;
    const groupedExpenses = new Map<string, CategorySummary>();

    for (const transaction of transactions) {
      if (transaction.status === "pending") {
        if (transaction.type === TransactionType.expense) {
          pendingExpenses += transaction.amount;
        }
        continue;
      }
      if (transaction.type === TransactionType.expense) {
        const existing =
          groupedExpenses.get(transaction.categoryId) ?? {
            categoryId: transaction.categoryId,
            categoryName: transaction.category.name,
            categoryColor: transaction.category.color,
            amount: 0,
            percentage: 0,
          };

        existing.amount += transaction.amount;
        groupedExpenses.set(transaction.categoryId, existing);

        totalExpenses += transaction.amount;
      } else {
        totalIncomes += transaction.amount;
      }
    }

    let previousBalance = 0;
    for (const transaction of previousTransactions) {
      if (transaction.type === TransactionType.expense) {
        previousBalance -= transaction.amount;
      } else {
        previousBalance += transaction.amount;
      }
    }

    
    const monthResult = Number((totalIncomes - totalExpenses).toFixed(2));
    const balance = Number((previousBalance + monthResult).toFixed(2));
    const projectedBalance = Number((balance - pendingExpenses).toFixed(2));

    const expensesByCategory = Array.from(groupedExpenses.values())
      .map((entry) => ({
        ...entry,
        percentage: totalExpenses
          ? Number(((entry.amount / totalExpenses) * 100).toFixed(2))
          : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const summary: TransactionSummary = {
      totalExpenses,
      totalIncomes,
      balance,          
      previousBalance,  
      monthResult,     
      pendingExpenses,
      projectedBalance,
      totalBankBalance,
      expensesByCategory,
    };

    reply.send(summary);
  } catch (err) {
  request.log.error({ err }, "Error fetching transactions summary");
  reply.status(500).send({ error: "Internal Server Error" });
}
};
