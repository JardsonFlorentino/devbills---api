import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import type { Prisma } from "../generated/prisma/client";

dayjs.extend(utc);

export function utcMonth(year: number, month: number) {
  return dayjs.utc(Date.UTC(year, month - 1, 1));
}

export function addUtcMonths(date: Date, months: number) {
  return dayjs.utc(date).add(months, "month").toDate();
}

export function transactionDateRange(range: { gte?: Date; lt: Date }): Prisma.TransactionWhereInput {
  return {
    OR: [
      { dueDate: range },
      { dueDate: null, date: range },
    ],
  };
}

export function invoiceMonth(purchaseDate: Date, closingDay: number, dueDay: number) {
  const purchase = dayjs.utc(purchaseDate);
  const closingOffset = purchase.date() >= closingDay ? 1 : 0;
  const dueOffset = dueDay < closingDay ? 1 : 0;
  return purchase.startOf("month").add(closingOffset + dueOffset, "month");
}
