import dayjs from "dayjs";
import type { FastifyReply, FastifyRequest } from "fastify";
import prisma from "../../config/prisma";
import { getHistoricalTransactionsSchema } from "../../schemas/transaction.schema";
import { transactionDateRange, utcMonth } from "../../services/transactionDates";
import "dayjs/locale/pt-br";

export const getHistoricalTransactions = async (
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> => {
  const userId = request.userId;
  if (!userId) {
    reply.status(401).send({ error: "Usuario não autenticado" });
    return;
  }

  const query = getHistoricalTransactionsSchema.safeParse(request.query);
  if (!query.success) {
    reply.status(400).send({ error: query.error.issues[0].message });
    return;
  }
  const { month, year, months = 6 } = query.data;
  const baseMonth = utcMonth(year, month).locale("pt-br");
  const firstMonth = baseMonth.subtract(months - 1, "month");

  try {
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        status: "paid",
        isTransfer: false,
        ...transactionDateRange({
          gte: firstMonth.toDate(),
          lt: baseMonth.add(1, "month").toDate(),
        }),
      },
      select: {
        amount: true,
        type: true,
        date: true,
        dueDate: true,
      },
    });

    const monthlyData = Array.from({ length: months }, (_, i) => {
      const date = firstMonth.add(i, "month");

      return {
        name: date.format("MMM/YYYY"),
        income: 0,
        expenses: 0,
      };
    });

    transactions.forEach((transaction) => {
      const monthKey = dayjs.utc(transaction.dueDate ?? transaction.date).locale("pt-br").format("MMM/YYYY");
      const monthData = monthlyData.find((m) => m.name === monthKey);

      if (monthData) {
        if (transaction.type === "income") {
          monthData.income += transaction.amount;
        } else {
          monthData.expenses += transaction.amount;
        }
      }
    });
    reply.send({ history: monthlyData });
  } catch (error) {
    request.log.error({ err: error }, "Error fetching historical transactions");
    reply.status(500).send({ error: "Internal Server Error" });
  }
};
