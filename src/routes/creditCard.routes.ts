import type { FastifyInstance } from "fastify";
import {
  createCreditCard, deleteCreditCard, getCreditCards, payInvoice, updateCreditCard,
} from "../controllers/creditCard.controller";
import { authMiddlewares } from "../middlewares/auth.middlewares";

export default async function creditCardRoutes(fastify: FastifyInstance) {
  fastify.addHook("preHandler", authMiddlewares);
  fastify.setErrorHandler((error, request, reply) => {
    if (error.statusCode && error.statusCode < 500) {
      return reply.status(error.statusCode).send({ error: error.message });
    }
    request.log.error({ err: error }, "Credit card request failed");
    return reply.status(500).send({ error: "Internal Server Error" });
  });
  fastify.get("/", getCreditCards);
  fastify.post("/", createCreditCard);
  fastify.put("/:id", updateCreditCard);
  fastify.delete("/:id", deleteCreditCard);
  fastify.patch("/:id/pay-invoice", payInvoice);
}
