import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function seedDepartmentsAndStaff() {
  const depts = [
    { name: 'Roads & Highways', categories: ['Pothole', 'Streetlight', 'Traffic'] },
    { name: 'Sanitation & Waste', categories: ['Garbage', 'Vandalism'] },
    { name: 'Water & Sewage', categories: ['Water Leak', 'Drainage'] },
    { name: 'Public Safety', categories: ['Noise', 'Safety'] },
  ];

  for (const deptData of depts) {
    try {
      const existing = await prisma.department.findUnique({ where: { name: deptData.name } });
      if (!existing) {
        await prisma.department.create({ data: deptData });
        console.log(`✅ Created department: ${deptData.name}`);
      } else {
        console.log(`ℹ️  Department already exists: ${deptData.name}`);
      }
    } catch (error) {
      console.error(`❌ Error creating department ${deptData.name}:`, error);
    }
  }

  // Also create a demo staff member
  const staffEmail = 'demo@staff.com';
  const existingStaff = await prisma.user.findUnique({ where: { email: staffEmail } });
  if (!existingStaff) {
    const passwordHash = await bcrypt.hash('demo123', 10);
    await prisma.user.create({
      data: {
        email: staffEmail,
        passwordHash,
        name: 'Demo Staff',
        role: UserRole.STAFF
      }
    });
    console.log(`✅ Created demo staff account: ${staffEmail}`);
  } else {
    console.log(`ℹ️  Demo staff account already exists: ${staffEmail}`);
  }
}

seedDepartmentsAndStaff()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
