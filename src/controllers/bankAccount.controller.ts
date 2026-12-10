import type { FastifyReply, FastifyRequest } from "fastify";
import prisma from "../config/prisma";
import { bankAccountParamsSchema, bankAccountSchema, transferSchema } from "../schemas/bankAccount.schema";
import { listBankAccountsWithBalances } from "../services/bankAccount.service";

export async function getBankAccounts(request: FastifyRequest, reply: FastifyReply) {
  return reply.send(await listBankAccountsWithBalances(request.userId!));
}

export async function createBankAccount(request: FastifyRequest, reply: FastifyReply) {
  const body = bankAccountSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.issues[0].message });
  }
  const account = await prisma.bankAccount.create({ data: { ...body.data, userId: request.userId! } });
  return reply.status(201).send(account);
}

export async function updateBankAccount(request: FastifyRequest, reply: FastifyReply) {
  const params = bankAccountParamsSchema.safeParse(request.params);
  if (!params.success) {
    return reply.status(400).send({ error: "Invalid bank account ID" });
  }
  const body = bankAccountSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.issues[0].message });
  }
  const [account] = await prisma.bankAccount.updateManyAndReturn({
    where: { id: params.data.id, userId: request.userId! },
    data: body.data,
  });
  if (!account) {
    return reply.status(404).send({ error: "Bank account not found" });
  }
  return reply.send(account);
}

export async function deleteBankAccount(request: FastifyRequest, reply: FastifyReply) {
  const params = bankAccountParamsSchema.safeParse(request.params);
  if (!params.success) {
    return reply.status(400).send({ error: "Invalid bank account ID" });
  }
  const { count } = await prisma.bankAccount.deleteMany({
    where: { id: params.data.id, userId: request.userId! },
  });
  if (!count) {
    return reply.status(404).send({ error: "Bank account not found" });
  }
  return reply.status(204).send();
}

export async function transferBetweenBankAccounts(request: FastifyRequest, reply: FastifyReply) {
  const body = transferSchema.safeParse(request.body);
  if (!body.success) {
    return reply.status(400).send({ error: body.error.issues[0].message });
  }
  const userId = request.userId!;
  const { bankAccountId, destinationBankAccountId, date } = body.data;
  const accounts = await prisma.bankAccount.count({
    where: { userId, id: { in: [bankAccountId, destinationBankAccountId] } },
  });
  if (accounts !== 2) {
    return reply.status(400).send({ error: "Invalid source or destination bank account" });
  }
  const category = await prisma.category.findUnique({
    where: { name_type: { name: "Outras Despesas", type: "expense" } },
  })
    ?? await prisma.category.findFirst({ where: { type: "expense" }, orderBy: { id: "asc" } })
    ?? await prisma.category.findFirst({ orderBy: { id: "asc" } });
  if (!category) {
    return reply.status(409).send({ error: "A category is required to create a transfer" });
  }
  const transaction = await prisma.transaction.create({
    data: {
      ...body.data,
      userId,
      categoryId: category.id,
      isTransfer: true,
      type: "expense",
      status: "paid",
      paymentMethod: "pix",
      dueDate: date,
      paidAt: date,
    },
  });
  return reply.status(201).send(transaction);
}
