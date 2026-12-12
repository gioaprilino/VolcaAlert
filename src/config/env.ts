import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  MAGMA_BASE_URL: z.string().url().optional().or(z.literal("")),
  MAGMA_APP_ID: z.string().optional(),
  MAGMA_SECRET_KEY: z.string().optional()
});

export const env = schema.parse(process.env);
