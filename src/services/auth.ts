import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type { LoginInput, RegisterInput } from "../schemas/auth.js";

const SALT_ROUNDS = 12;

// compared against when the email is unknown, so both failures take the same time
const DUMMY_HASH = bcrypt.hashSync("dummy-password", SALT_ROUNDS);

const publicFields = { id: true, email: true, role: true, createdAt: true } as const;

function signToken(userId: string) {
  return jwt.sign({}, env.JWT_SECRET, { subject: userId, expiresIn: "1d" });
}

export async function register({ email, password }: RegisterInput) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    // the role is never taken from the request: everyone registers as a customer
    const user = await prisma.user.create({
      data: { email, passwordHash },
      select: publicFields,
    });
    return { user, token: signToken(user.id) };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AppError(409, "Email is already registered");
    }
    throw error;
  }
}

export async function login({ email, password }: LoginInput) {
  const found = await prisma.user.findUnique({ where: { email } });
  const matches = await bcrypt.compare(password, found?.passwordHash ?? DUMMY_HASH);

  if (!found || !matches) {
    throw new AppError(401, "Invalid email or password");
  }

  const user = { id: found.id, email: found.email, role: found.role, createdAt: found.createdAt };
  return { user, token: signToken(user.id) };
}

export async function getUser(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, select: publicFields });
  if (!user) throw new AppError(401, "User no longer exists");
  return user;
}
