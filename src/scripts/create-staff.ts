import bcrypt from "bcrypt";
import { prisma } from "../lib/prisma.js";
import { registerSchema } from "../schemas/auth.js";

const [email, password, role] = process.argv.slice(2);

if (role !== "AGENT" && role !== "ADMIN") {
  console.error("Usage: npm run staff:create -- <email> <password> <AGENT|ADMIN>");
  process.exit(1);
}

try {
  const input = registerSchema.parse({ email, password });
  const existing = await prisma.user.findUnique({ where: { email: input.email } });

  if (existing) {
    // an existing account is only promoted, its password is never touched
    await prisma.user.update({ where: { id: existing.id }, data: { role } });
    console.log(`${input.email} is now ${role}`);
  } else {
    const passwordHash = await bcrypt.hash(input.password, 12);
    await prisma.user.create({ data: { email: input.email, passwordHash, role } });
    console.log(`Created ${role} ${input.email}`);
  }
} finally {
  await prisma.$disconnect();
}
