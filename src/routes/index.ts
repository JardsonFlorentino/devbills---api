import type { FastifyInstance } from "fastify";
import categoryRoutes from "./category.routes";
import transactionRoutes from "./transaction.routes";
import creditCardRoutes from "./creditCard.routes";
import bankAccountRoutes from "./bankAccount.routes";

async function routes(fastify: FastifyInstance): Promise<void> {

    fastify.get('/health', async () => {
        return {
            status: 'ok',
            message: 'DevBills API is up and running!'
        };
    });

    fastify.register(categoryRoutes, { prefix: '/categories' });
    fastify.register(transactionRoutes, { prefix: '/transactions' });
    fastify.register(creditCardRoutes, { prefix: '/credit-cards' });
    fastify.register(bankAccountRoutes, { prefix: '/bank-accounts' });

}



export default routes
