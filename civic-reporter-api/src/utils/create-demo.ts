import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function createDemoUsers() {
  try {
    // Create departments first
    const departments = [
      { name: 'Sanitation' },
      { name: 'Public Works' },
      { name: 'Water Supply' },
      { name: 'Electricity' },
      { name: 'Traffic' }
    ];

    for (const dept of departments) {
      await prisma.department.upsert({
        where: { name: dept.name },
        update: {},
        create: { name: dept.name }
      });
    }

    // Create demo users
    const users = [
      {
        email: 'admin@civic.local',
        password: 'admin123',
        name: 'Administrator',
        role: UserRole.ADMIN
      },
      {
        email: 'citizen@civic.local', 
        password: 'citizen123',
        name: 'John Citizen',
        role: UserRole.CITIZEN
      },
      {
        email: 'staff@civic.local',
        password: 'staff123', 
        name: 'Staff Member',
        role: UserRole.STAFF
      }
    ];

    for (const user of users) {
      const existing = await prisma.user.findUnique({ where: { email: user.email } });
      if (!existing) {
        const passwordHash = await bcrypt.hash(user.password, 10);
        await prisma.user.create({
          data: {
            email: user.email,
            passwordHash,
            name: user.name,
            role: user.role
          }
        });
        console.log(`Created user: ${user.email} (${user.role})`);
      } else {
        console.log(`User already exists: ${user.email}`);
      }
    }

    console.log('✅ Demo users created successfully!');
    console.log('\nDemo Login Credentials:');
    console.log('Admin: admin@civic.local / admin123');
    console.log('Citizen: citizen@civic.local / citizen123');
    console.log('Staff: staff@civic.local / staff123');

  } catch (error) {
    console.error('Error creating demo users:', error);
  } finally {
    await prisma.$disconnect();
  }
}

createDemoUsers();