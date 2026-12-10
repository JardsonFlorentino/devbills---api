import type { FastifyInstance } from "fastify";
import createTransaction from "../controllers/transactions/createTransaction.controller";
import { deleteTransaction } from "../controllers/transactions/deleteTransaction.controller";
import { getHistoricalTransactions } from "../controllers/transactions/getHistoricalTransactions.controller";
import { getTransactions } from "../controllers/transactions/getTransactions.controller";
import { getTransactionsSummary } from "../controllers/transactions/getTransactionsSummary.controller";
import { payTransaction } from "../controllers/transactions/payTransaction.controller";
import { updateTransaction } from "../controllers/transactions/updateTransaction.controller";
import { authMiddlewares } from "../middlewares/auth.middlewares";

export default async function transactionRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", authMiddlewares);

  fastify.post("/", createTransaction);
  fastify.get("/", getTransactions);
  fastify.get("/summary", getTransactionsSummary);
  fastify.get("/historical", getHistoricalTransactions);
  fastify.delete("/:id", deleteTransaction);
  fastify.put("/:id", updateTransaction);
  fastify.patch("/:id/pay", payTransaction);
}
