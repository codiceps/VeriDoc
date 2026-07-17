const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('password123', 10);
  const m2 = await prisma.user.upsert({
    where: { email: 'mahasiswa2@test.com' },
    update: {},
    create: {
      email: 'mahasiswa2@test.com',
      name: 'Mahasiswa Dua',
      password: hashedPassword,
      role: 'mahasiswa'
    }
  });
  console.log('Created mahasiswa2:', m2.id);
}

main().catch(console.error).finally(() => prisma.$disconnect());
