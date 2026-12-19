import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email());

// bcrypt ignores everything past 72 bytes
const password = z
  .string()
  .refine((value) => Buffer.byteLength(value) <= 72, "Password is too long");

export const registerSchema = z.object({
  email,
  password: password.min(8, "Password must be at least 8 characters"),
});

export const loginSchema = z.object({
  email,
  password: password.min(1, "Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
