// src/app.ts
import Fastify from "fastify";
import cors from "@fastify/cors";
import routes from "./routes";
import { env } from "./config/env";
import { prismaDisconnect } from "./config/prisma";

const app = Fastify({
  logger: {
    level: env.NODE_ENV === "dev" ? "info" : "error",
  },
});

app.addHook("onClose", async () => {
  await prismaDisconnect();
});

const normalizeOrigin = (origin: string): string => origin.trim().replace(/\/+$/, "");

const configuredOrigins = env.CORS_ORIGIN.split(",").map(normalizeOrigin);
const allowAnyOrigin = configuredOrigins.includes("*");
const allowedOrigins = new Set([
  "https://controlefin.jardsonflorentino.com.br",
  "http://localhost:5173",
  "https://controleja-interface.vercel.app",
  "https://controleja.jardsonflorentino.com.br",
  ...configuredOrigins.filter((origin) => origin && origin !== "*"),
].map(normalizeOrigin));

app.register(cors, {
  origin: (origin, callback) => {
    if (!origin) {
      callback(null, false);
      return;
    }

    callback(
      null,
      allowAnyOrigin || allowedOrigins.has(normalizeOrigin(origin)),
    );
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
  optionsSuccessStatus: 204,
});

app.addHook("onRequest", (request, _reply, done) => {
  console.log("[REQ]", request.method, request.url, "origin=", request.headers.origin);
  done();
});

// Rotas com prefixo /api
app.register(routes, { prefix: "/api" });

export default app;
