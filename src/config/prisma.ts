import { PrismaClient } from "../generated/prisma/client";

const prisma = new PrismaClient();

export const prismaConnect = async () => {
    try {
        await prisma.$connect();
        console.log("DB connected successfully");
    } catch (err) {
        console.error("DB connection error:", err);
        throw err;
    }

}

export const prismaDisconnect = async (): Promise<void> => {
    await prisma.$disconnect();
};

export default prisma;