import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce.number().default(4000),

  DATABASE_URL: z.string(),

  CORS_ORIGIN: z.string().default("http://localhost:3000"),

  MAGMA_BASE_URL: z.string().optional(),
  MAGMA_APP_ID: z.string().optional(),
  MAGMA_SECRET_KEY: z.string().optional(),

  // MAGMA authentication
  MAGMA_BEARER_TOKEN: z.string().optional(),
  MAGMA_BEARER_TOKEN_EXPIRES_AT: z.string().optional(),

JWT_SECRET: z.string().min(32),

BOOTSTRAP_ADMIN_NAME: z.string().optional(),
BOOTSTRAP_ADMIN_EMAIL: z.string().email().optional(),
BOOTSTRAP_ADMIN_PASSWORD: z.string().min(12).optional(),
});

export const env = envSchema.parse(process.env);
