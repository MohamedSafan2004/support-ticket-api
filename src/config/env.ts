import "dotenv/config";
import { z } from "zod";

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.url(),

    JWT_SECRET: z.string().min(32),

    CACHE_ENABLED: z.stringbool().default(false),
    REDIS_URL: z.url().optional(),
    CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  })
  .refine((v) => !v.CACHE_ENABLED || !!v.REDIS_URL, {
    message: "REDIS_URL is required when CACHE_ENABLED=true",
    path: ["REDIS_URL"],
  });

export const env = schema.parse(process.env);
