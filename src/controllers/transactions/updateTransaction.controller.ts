import type { FastifyReply, FastifyRequest } from "fastify";
import prisma from "../../config/prisma";
import { deleteTransactionSchema, updateTransactionSchema } from "../../schemas/transaction.schema";
import { findOwnedBankAccount } from "../../services/bankAccount.service";

export async function updateTransaction(request: FastifyRequest, reply: FastifyReply) {
  const userId = request.userId;
  if (!userId) {
    return reply.status(401).send({ message: "Unauthorized" });
  }
  const params = deleteTransactionSchema.safeParse(request.params);
  if (!params.success) {
    return reply.status(400).send({ error: params.error.issues[0].message });
  }
  const body = updateTransactionSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.issues[0].message });
  }

  const { id } = params.data;
  const changes = body.data;
  try {
    const current = await prisma.transaction.findUnique({ where: { id, userId } });
    if (!current) {
      return reply.status(404).send({ error: "Transaction not found" });
    }
    if (changes.categoryId && !await prisma.category.findUnique({
      where: { id: changes.categoryId, type: current.type },
    })) {
      return reply.status(400).send({ error: "Invalid category for the transaction type" });
    }
    if (changes.bankAccountId && !await findOwnedBankAccount(changes.bankAccountId, userId)) {
      return reply.status(400).send({ error: "Invalid bank account" });
    }

    const status = changes.status ?? current.status;
    const paymentMethod = changes.paymentMethod ?? current.paymentMethod;
    let creditCardId = changes.creditCardId;
    let dueDate = changes.dueDate;
    let paidAt = status === "pending" ? null : current.paidAt;
    if (current.isTransfer) {
      const date = changes.date ?? current.date;
      if (status !== "paid" || paymentMethod !== "pix" || creditCardId ||
          changes.bankAccountId === null ||
          (changes.bankAccountId && changes.bankAccountId === current.destinationBankAccountId) ||
          (dueDate !== undefined && dueDate?.getTime() !== date.getTime())) {
        return reply.status(400).send({ error: "Transfer must remain paid via pix between distinct accounts, with due date equal to date" });
      }
      dueDate = date;
      paidAt = date;
    } else {
      const cardExpense = current.type === "expense" && paymentMethod === "credit_card";
      if (creditCardId && (!cardExpense || !await prisma.creditCard.findUnique({
        where: { id: creditCardId, userId },
      }))) {
        return reply.status(400).send({ error: "Invalid credit card" });
      }
      if (cardExpense && (creditCardId === null ||
          (current.paymentMethod !== "credit_card" && !creditCardId))) {
        return reply.status(400).send({ error: "Credit card is required" });
      }
      if (!cardExpense && changes.paymentMethod !== undefined) {
        creditCardId = null;
      }
      if (changes.status === "paid" && !paidAt) {
        paidAt = new Date();
      }
    }

    const [transaction] = await prisma.transaction.updateManyAndReturn({
      where: { id, userId, updatedAt: current.updatedAt },
      data: { ...changes, creditCardId, dueDate, paidAt },
    });
    if (!transaction) {
      return reply.status(409).send({ error: "Transaction changed during the update" });
    }
    return reply.send(transaction);
  } catch (error) {
    request.log.error({ err: error }, "Error updating transaction");
    return reply.status(500).send({ error: "Internal Server Error" });
  }
}
