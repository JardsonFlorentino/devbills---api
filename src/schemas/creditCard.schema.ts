import { z } from "zod";
import { paymentAccountSchema } from "./bankAccount.schema";

export const creditCardSchema = z.object({
  name: z.string().trim().min(1),
  brand: z.enum(["visa", "mastercard", "elo", "amex", "hipercard", "other"]).default("visa"),
  lastDigits: z.string().regex(/^\d{4}$/, "Informe os 4 últimos dígitos do cartão"),
  limit: z.number().positive(),
  availableLimit: z.number().optional(),
  closingDay: z.number().int().min(1).max(31),
  dueDay: z.number().int().min(1).max(31),
  color: z.string().trim().min(1),
});

export const creditCardParamsSchema = z.object({ id: z.string().uuid() });

export const payInvoiceSchema = paymentAccountSchema.extend({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2000).max(2100),
});
