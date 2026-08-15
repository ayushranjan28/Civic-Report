import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_DEPARTMENTS = [
  { name: 'Sanitation',   categories: ['Garbage', 'Sewage'] },
  { name: 'Public Works', categories: ['Pothole', 'Road Damage', 'Tree Fall'] },
  { name: 'Water Supply', categories: ['Water Leak'] },
  { name: 'Electricity',  categories: ['Electricity', 'Street Light'] },
  { name: 'Traffic',      categories: ['Traffic Signal'] },
];

/**
 * Seeds the database with default departments.
 * Safe to call multiple times — uses upsert so it never duplicates.
 */
export async function seedDefaults(): Promise<void> {
  for (const dept of DEFAULT_DEPARTMENTS) {
    await prisma.department.upsert({
      where: { name: dept.name },
      update: { categories: dept.categories },
      create: { name: dept.name, categories: dept.categories },
    });
  }
  // eslint-disable-next-line no-console
  console.log('✅ Default departments seeded');
}
