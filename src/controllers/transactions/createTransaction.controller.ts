import type { FastifyReply, FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";
import { createTransactionsSchema } from "../../schemas/transaction.schema";
import prisma from "../../config/prisma";
import { addUtcMonths, invoiceMonth } from "../../services/transactionDates";
import { findOwnedBankAccount } from "../../services/bankAccount.service";

const createTransaction = async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
  const userId = request.userId; // This should come from authenticated user context

  if (!userId) {
    reply.status(401).send({ message: "Unauthorized" });
    return;
  }

  const result = createTransactionsSchema.safeParse(request.body);

  if (!result.success) {
    const errorMessage =
      result.error.issues && result.error.issues.length > 0
        ? result.error.issues[0].message
        : "Invalid input data";

    return reply.status(400).send({ errors: errorMessage });
  }

  const { creditCardId, installments, repeatMonths, ...transaction } = result.data;
  const cardExpense = transaction.type === "expense" && transaction.paymentMethod === "credit_card";
  if (cardExpense ? !creditCardId : !!creditCardId || installments > 1) {
    return reply.status(400).send({
      error: cardExpense
        ? "Credit card is required"
        : "A credit card and installments are only supported for credit card expenses",
    });
  }
  if (transaction.paymentMethod === "credit_card" && repeatMonths > 1) {
    return reply.status(400).send({ error: "Recurring transactions cannot use credit card payment" });
  }

  try {
    const category = await prisma.category.findUnique({
      where: {
        id: transaction.categoryId,
        type: transaction.type,
      },
    });

    if (!category) {
      return reply.status(400).send({ error: "Invalid category for the transaction type" });
    }

    if (transaction.bankAccountId && !await findOwnedBankAccount(transaction.bankAccountId, userId)) {
      return reply.status(400).send({ error: "Invalid bank account" });
    }

    if (!cardExpense) {
      if (repeatMonths > 1) {
        const installmentGroupId = randomUUID();
        const transactions = await prisma.$transaction(Array.from({ length: repeatMonths }, (_, index) => {
          const status = index === 0 ? transaction.status : "pending";
          return prisma.transaction.create({
            data: {
              ...transaction,
              userId,
              date: addUtcMonths(transaction.date, index),
              dueDate: transaction.dueDate ? addUtcMonths(transaction.dueDate, index) : transaction.dueDate,
              status,
              paidAt: status === "paid" ? new Date() : null,
              installments: repeatMonths,
              currentInstallment: index + 1,
              installmentGroupId,
            },
            include: { category: true },
          });
        }));
        return reply.status(201).send(transactions);
      }
      const newTransaction = await prisma.transaction.create({
        data: {
          ...transaction,
          userId,
          paidAt: transaction.status === "paid" ? new Date() : null,
        },
        include: { category: true },
      });
      return reply.status(201).send(newTransaction);
    }

    const card = await prisma.creditCard.findUnique({ where: { id: creditCardId!, userId } });
    if (!card) {
      return reply.status(400).send({ error: "Invalid credit card" });
    }

    const cents = Math.round(transaction.amount * 100);
    if (installments > 1 && (
      !Number.isSafeInteger(cents) || cents < installments || cents / 100 !== transaction.amount
    )) {
      return reply.status(400).send({ error: "Amount must split into positive installments in cents" });
    }

    const firstInvoiceMonth = invoiceMonth(transaction.date, card.closingDay, card.dueDay);
    const installmentGroupId = installments > 1 ? randomUUID() : null;
    const baseCents = Math.floor(cents / installments);
    const remainder = cents % installments;
    const writes = Array.from({ length: installments }, (_, index) => {
      const month = firstInvoiceMonth.add(index, "month");
      return prisma.transaction.create({
        data: {
          ...transaction,
          userId,
          amount: installments === 1 ? transaction.amount : (baseCents + Number(index < remainder)) / 100,
          creditCardId: card.id,
          dueDate: month.date(Math.min(card.dueDay, month.daysInMonth())).toDate(),
          status: "pending",
          paidAt: null,
          installments,
          currentInstallment: index + 1,
          installmentGroupId,
        },
        include: { category: true },
      });
    });
    const transactions = await prisma.$transaction(writes);
    reply.status(201).send(installments === 1 ? transactions[0] : transactions);
  } catch (error) {
    request.log.error(" Error creating transaction: ");
    reply.status(500).send({ error: "Internal Server Error" });
  }
};

export default createTransaction;
