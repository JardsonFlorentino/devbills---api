import type { FastifyReply, FastifyRequest } from "fastify";
import prisma from "../config/prisma";
import { creditCardParamsSchema, creditCardSchema, payInvoiceSchema } from "../schemas/creditCard.schema";
import { utcMonth } from "../services/transactionDates";
import { findOwnedBankAccount } from "../services/bankAccount.service";

export async function getCreditCards(request: FastifyRequest, reply: FastifyReply) {
  const userId = request.userId!;
  const [cards, pendingExpenses] = await Promise.all([
    prisma.creditCard.findMany({ where: { userId }, orderBy: { name: "asc" } }),
    prisma.transaction.groupBy({
      by: ["creditCardId"],
      where: { userId, status: "pending", type: "expense", creditCardId: { not: null } },
      _sum: { amount: true },
    }),
  ]);
  const limits = new Map(pendingExpenses.map(({ creditCardId, _sum }) => [creditCardId, _sum.amount ?? 0]));
  return reply.send(cards.map((card) => {
    const usedLimit = card.initialUsedLimit + (limits.get(card.id) ?? 0);
    return { ...card, usedLimit, availableLimit: card.limit - usedLimit };
  }));
}

export async function createCreditCard(request: FastifyRequest, reply: FastifyReply) {
  const body = creditCardSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.issues[0].message });
  }
  const { availableLimit, ...data } = body.data;
  const card = await prisma.creditCard.create({
    data: {
      ...data,
      userId: request.userId!,
      initialUsedLimit: availableLimit === undefined ? 0 : Math.max(0, data.limit - availableLimit),
    },
  });
  return reply.status(201).send(card);
}

export async function updateCreditCard(request: FastifyRequest, reply: FastifyReply) {
  const params = creditCardParamsSchema.safeParse(request.params);
  if (!params.success) {
    return reply.status(400).send({ error: "Invalid credit card ID" });
  }
  const body = creditCardSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.issues[0].message });
  }
  const userId = request.userId!;
  const id = params.data.id;
  const { availableLimit, ...data } = body.data;
  let initialUsedLimit: number | undefined;
  if (availableLimit !== undefined) {
    const { _sum } = await prisma.transaction.aggregate({
      where: { userId, creditCardId: id, status: "pending", type: "expense" },
      _sum: { amount: true },
    });
    initialUsedLimit = Math.max(0, data.limit - availableLimit - (_sum.amount ?? 0));
  }
  const [card] = await prisma.creditCard.updateManyAndReturn({
    where: { id, userId },
    data: { ...data, initialUsedLimit },
  });
  if (!card) {
    return reply.status(404).send({ error: "Credit card not found" });
  }
  return reply.send(card);
}

export async function deleteCreditCard(request: FastifyRequest, reply: FastifyReply) {
  const params = creditCardParamsSchema.safeParse(request.params);
  if (!params.success) {
    return reply.status(400).send({ error: "Invalid credit card ID" });
  }
  const { count } = await prisma.creditCard.deleteMany({
    where: { id: params.data.id, userId: request.userId! },
  });
  if (!count) {
    return reply.status(404).send({ error: "Credit card not found" });
  }
  return reply.status(204).send();
}

export async function payInvoice(request: FastifyRequest, reply: FastifyReply) {
  const params = creditCardParamsSchema.safeParse(request.params);
  if (!params.success) {
    return reply.status(400).send({ error: "Invalid credit card ID" });
  }
  const body = payInvoiceSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.issues[0].message });
  }
  const userId = request.userId!;
  const card = await prisma.creditCard.findUnique({ where: { id: params.data.id, userId } });
  if (!card) {
    return reply.status(404).send({ error: "Credit card not found" });
  }
  const { bankAccountId } = body.data;
  if (bankAccountId && !await findOwnedBankAccount(bankAccountId, userId)) {
    return reply.status(400).send({ error: "Invalid bank account" });
  }
  const month = utcMonth(body.data.year, body.data.month);
  const { count } = await prisma.transaction.updateMany({
    where: {
      userId,
      creditCardId: card.id,
      status: "pending",
      dueDate: { gte: month.toDate(), lt: month.add(1, "month").toDate() },
    },
    data: { status: "paid", paidAt: new Date(), bankAccountId },
  });
  return reply.send({ count });
}
