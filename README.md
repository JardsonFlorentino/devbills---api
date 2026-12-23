## 💰 ControleFin - API (Backend)

![CI](https://github.com/JardsonFlorentino/controlefin-api/actions/workflows/ci.yml/badge.svg)

API RESTful para gerenciamento de finanças pessoais e de pequenos negócios, responsável por todas as regras de negócio e persistência de dados do **ControleFin**.
Fornece endpoints para transações, contas bancárias, cartões de crédito, transferências, recorrências, categorias, resumos mensais e histórico financeiro.

## 🌐 Projeto
- 🔗 Front-end: [https://github.com/JardsonFlorentino/controlefin-interface](https://github.com/JardsonFlorentino/controlefin-interface)
- 🔗 Back-end: [https://github.com/JardsonFlorentino/controlefin-api](https://github.com/JardsonFlorentino/controlefin-api)
- 🔗 Aplicação online: [https://controlefin.jardsonflorentino.com.br/](https://controlefin.jardsonflorentino.com.br/)

A **ControleFin API** é o back-end de uma aplicação full stack de controle financeiro projetada com foco em boas práticas de API moderna:

- Servidor HTTP performático com Fastify
- Acesso a banco de dados com Prisma ORM
- Cálculo de saldo acumulado entre meses
- Resumo financeiro com agrupamento por categoria
- Autenticação via Firebase Admin (service account em variáveis de ambiente)
- Validação de entrada com Zod

## 🚀 Funcionalidades (Backend)

✅ CRUD de transações:

- Criação, listagem e exclusão de receitas e despesas
- Associação a categorias personalizadas

✅ Resumo mensal (/transactions/summary):

- Total de receitas e despesas do mês
- Saldo inicial do mês (acumulado dos meses anteriores)
- Resultado do mês (receitas − despesas)
- Saldo total até o fim do mês
- Despesas agrupadas por categoria com valor e percentual

✅ Histórico financeiro (/transactions/historical):

- Retorno de dados agregados por mês para gráficos

✅ Categorias:

- Listagem de categorias com nome e cor

✅ Autenticação:

- Identificação do usuário por userId derivado do Firebase (middleware de auth)

## Cartões, formas de pagamento e contas a pagar

As rotas abaixo usam o token Firebase no cabeçalho `Authorization: Bearer <token>`.

| Rota | Comportamento |
| --- | --- |
| `GET /api/credit-cards` | Lista os cartões com `initialUsedLimit`, `usedLimit` (uso inicial mais despesas pendentes) e `availableLimit` (limite menos uso). |
| `POST /api/credit-cards` | Cria um cartão e retorna `201`. |
| `PUT /api/credit-cards/:id` | Atualiza os dados completos do cartão. |
| `DELETE /api/credit-cards/:id` | Exclui o cartão e retorna `204`. As transações permanecem no histórico. |
| `PATCH /api/credit-cards/:id/pay-invoice` | Recebe `{ month, year }`, dá baixa nas pendências da fatura com vencimento no mês UTC e retorna `{ count }`. |
| `PATCH /api/transactions/:id/pay` | Dá baixa em uma despesa pendente e retorna a transação atualizada. |

O cadastro e a edição de cartão recebem `name`, `brand` (`visa`, `mastercard`, `elo`, `amex`, `hipercard` ou `other`, com padrão `visa`), `lastDigits` (string com quatro dígitos), `limit` positivo, `closingDay` e `dueDay` inteiros de 1 a 31, e `color`.

O cadastro e a edição também aceitam `availableLimit`. Quando enviado, o uso inicial é recalculado a partir do limite total, do disponível informado e das despesas pendentes. Na edição, omitir `availableLimit` preserva o uso inicial gravado.

`POST /api/transactions` aceita `paymentMethod` (`cash`, `pix`, `debit`, `credit_card` ou `boleto`), `status` (`paid` ou `pending`), `dueDate`, `creditCardId` e `installments` (1 a 24). Os padrões são `pix`, `paid` e uma parcela. Despesas de cartão exigem um cartão do usuário e entram como pendentes com vencimento calculado em UTC. O endpoint retorna um objeto para lançamento único e um array para compras parceladas. A divisão usa centavos e exige que cada parcela tenha valor positivo.

`GET /api/transactions` aceita os filtros `status` e `creditCardId`. A listagem, o resumo e o histórico usam `dueDate` quando preenchido e `date` para os demais lançamentos. O resumo e o histórico incluem apenas valores pagos nos totais realizados. O resumo também retorna `pendingExpenses` e `projectedBalance`.

## Contas bancárias, transferências e recorrência

As rotas usam autenticação Firebase e limitam as operações aos registros do usuário.

| Rota | Comportamento |
| --- | --- |
| `GET /api/bank-accounts` | Lista contas com `currentBalance`, calculado a partir do saldo inicial e das movimentações pagas. |
| `POST /api/bank-accounts` e `PUT /api/bank-accounts/:id` | Recebem `name`, `type` (`checking`, `savings`, `wallet` ou `investment`), `initialBalance` e `color`. |
| `DELETE /api/bank-accounts/:id` | Retorna `204` e desvincula a conta das transações existentes. |
| `POST /api/bank-accounts/transfer` | Recebe `bankAccountId`, `destinationBankAccountId`, `amount`, `date` e, opcionalmente, `description`. Cria uma transferência paga via Pix entre duas contas distintas do usuário. |
| `PUT /api/transactions/:id` | Edita os campos enviados em uma única ocorrência. Preserva a data da baixa ao editar um lançamento já pago e limpa `paidAt` ao voltar para pendente. |

`POST /api/transactions` aceita `bankAccountId` e `repeatMonths` de 1 a 24 para lançamentos fora do cartão de crédito. A primeira ocorrência mantém o status informado e as seguintes ficam pendentes. Cada ocorrência repete o valor integral e recebe datas mensais calculadas em UTC. O endpoint retorna um array quando cria mais de uma ocorrência.

As rotas de baixa aceitam `bankAccountId` no corpo para debitar a conta escolhida. `GET /api/transactions?bankAccountId=...` inclui movimentações em que a conta é origem ou destino. O resumo e o histórico excluem transferências dos totais de receita e despesa. O resumo também retorna `totalBankBalance`, a soma dos saldos atuais de todas as contas do usuário.

## 🛠️ Stack Tecnológica (Backend)

- Node.js – Runtime JavaScript
- TypeScript – Tipagem estática
- Fastify – Framework HTTP de alta performance
- Prisma ORM – Acesso ao banco relacional
- PostgreSQL no Neon (configurado via `DATABASE_URL`)
- Firebase Admin SDK – Autenticação de usuários
- Zod – Validação de schemas (query/body)
- Dayjs (+ UTC) – Manipulação de datas
- Dotenv – Variáveis de ambiente

## 📦 Instalação Local (Backend)

Pré-requisitos

- Node.js 18+
- Banco PostgreSQL no Neon
- Conta Firebase (para gerar credenciais e usar no .env)

Passos

```bash

# Clonar o repositório da API
git clone https://github.com/JardsonFlorentino/controlefin-api.git
cd controlefin-api

# Instalar dependências
npm install
# ou
yarn install

# Gerar client do Prisma
npx prisma generate

# Criar arquivo de ambiente
cp .env.example .env
# Edite o .env com:
# DATABASE_URL=postgresql://... (URL do Neon com sslmode=require)
# FIREBASE_PROJECT_ID=...
# FIREBASE_CLIENT_EMAIL=...
# FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
# PORT=3333 (se quiser)

# Sincronizar o schema com o banco Neon
npx prisma db push

# Iniciar servidor em desenvolvimento
npm run dev
# ou
yarn dev
```

Por padrão, a API ficará disponível em algo como http://localhost:3001.


## 📁 Estrutura de Pastas (Backend)
Exemplo de organização:

```bash
src/
├── config/
│   ├── env.ts                 # Carregamento/validação de variáveis de ambiente
│   ├── prisma.ts              # Instância do Prisma Client
│   └── firebase.ts            # Inicialização do Firebase Admin
├── controllers/
│   ├── category.controller.ts
│   └── transactions/
│       ├── createTransaction.controller.ts
│       ├── deleteTransaction.controller.ts
│       ├── getTransactions.controller.ts
│       ├── getTransactionsSummary.controller.ts
│       └── getHistoricalTransactions.controller.ts
├── middlewares/
│   └── auth.middlewares.ts    # Middleware de autenticação (Firebase token → userId)
├── routes/
│   ├── category.routes.ts
│   ├── transaction.routes.ts
│   └── index.ts               # Registro das rotas no Fastify
├── schemas/
│   └── transaction.schema.ts  # Schemas Zod (query/body/params)
├── types/
│   ├── category.types.ts
│   └── transaction.types.ts
├── services/
│   └── globalCategories.service.ts
├── server.ts                  # Inicializa o Fastify
└── app.ts                     # Configurações principais da aplicação
```

## 🔐 Segurança e Segredos
As credenciais do Firebase (service account) são lidas via variáveis de ambiente e nunca devem ser commitadas no repositório.

O arquivo JSON original da service account deve ficar fora do versionamento git e ser referenciado apenas localmente ou convertido para env (FIREBASE_PRIVATE_KEY com quebras de linha \n).

Utilize .env e .env.example para documentar variáveis necessárias, mantendo o .env fora do controle de versão.

## 🙋‍♂️ Autor

Desenvolvido por Jardson

[Meu LinkedIn](https://www.linkedin.com/in/jardsonflorentino) | [Meu GitHub](https://github.com/JardsonFlorentino)
