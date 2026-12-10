import type { CategorySummary } from "./category.types";

export interface TransactionSummary {
  totalExpenses: number;              
  totalIncomes: number;               
  balance: number;                    
  previousBalance: number;            
  monthResult: number;                
  pendingExpenses: number;
  projectedBalance: number;
  totalBankBalance: number;
  expensesByCategory: CategorySummary[];
}
