import type { FastifyInstance } from "fastify";
import {
  createBankAccount, deleteBankAccount, getBankAccounts, transferBetweenBankAccounts, updateBankAccount,
} from "../controllers/bankAccount.controller";
import { authMiddlewares } from "../middlewares/auth.middlewares";

export default async function bankAccountRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", authMiddlewares);
  fastify.setErrorHandler((error, request, reply) => {
    if (error.statusCode && error.statusCode < 500) {
      return reply.status(error.statusCode).send({ error: error.message });
    }
    request.log.error({ err: error }, "Bank account request failed");
    return reply.status(500).send({ error: "Internal Server Error" });
  });

  fastify.get("/", getBankAccounts);
  fastify.post("/", createBankAccount);
  fastify.put("/:id", updateBankAccount);
  fastify.delete("/:id", deleteBankAccount);
  fastify.post("/transfer", transferBetweenBankAccounts);
}
