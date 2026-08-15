import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
dotenv.config();

async function test() {
  console.log("Connecting using DATABASE_URL...");
  console.log("DATABASE_URL is:", process.env.DATABASE_URL?.substring(0, 45) + "...");
  const prisma = new PrismaClient();
  try {
    const count = await prisma.user.count();
    console.log("SUCCESS! User count:", count);
  } catch (err: any) {
    console.error("FAILED to connect via DATABASE_URL:", err.message);
  } finally {
    await prisma.$disconnect();
  }
}

test();
