import type { FastifyReply, FastifyRequest } from "fastify";
import prisma from "../../config/prisma";
import { deleteTransactionSchema } from "../../schemas/transaction.schema";
import { paymentAccountSchema } from "../../schemas/bankAccount.schema";
import { findOwnedBankAccount } from "../../services/bankAccount.service";

export async function payTransaction(request: FastifyRequest, reply: FastifyReply) {
  const userId = request.userId;
  if (!userId) {
    return reply.status(401).send({ message: "Unauthorized" });
  }
  const params = deleteTransactionSchema.safeParse(request.params);
  if (!params.success) {
    return reply.status(400).send({ error: params.error.issues[0].message });
  }
  const body = paymentAccountSchema.safeParse(request.body ?? {});
  if (!body.success) {
    return reply.status(400).send({ error: body.error.issues[0].message });
  }
  const { bankAccountId } = body.data;
  try {
    if (bankAccountId && !await findOwnedBankAccount(bankAccountId, userId)) {
      return reply.status(400).send({ error: "Invalid bank account" });
    }
    const [transaction] = await prisma.transaction.updateManyAndReturn({
      where: { id: params.data.id, userId, type: "expense", status: "pending" },
      data: { status: "paid", paidAt: new Date(), bankAccountId },
    });
    if (!transaction) {
      return reply.status(404).send({ error: "Pending expense not found" });
    }
    return reply.send(transaction);
  } catch (error) {
    request.log.error({ err: error }, "Error paying transaction");
    return reply.status(500).send({ error: "Internal Server Error" });
  }
}
