import { z } from "zod";
import { BankAccountType } from "../generated/prisma/client";

export const bankAccountIdSchema = z.string().uuid();
export const bankAccountParamsSchema = z.object({ id: bankAccountIdSchema });

export const bankAccountSchema = z.object({
  name: z.string().trim().min(1),
  type: z.enum(BankAccountType).default("checking"),
  initialBalance: z.number().default(0),
  color: z.string().trim().min(1),
});

export const transferSchema = z.object({
  bankAccountId: bankAccountIdSchema,
  destinationBankAccountId: bankAccountIdSchema,
  amount: z.number().positive(),
  date: z.union([z.string(), z.number(), z.date()]).pipe(z.coerce.date()),
  description: z.string().trim().min(1).default("Transferência entre contas"),
}).refine(
  ({ bankAccountId, destinationBankAccountId }) => bankAccountId !== destinationBankAccountId,
  { message: "Source and destination accounts must be different", path: ["destinationBankAccountId"] },
);

export const paymentAccountSchema = z.object({
  bankAccountId: bankAccountIdSchema.optional(),
});
