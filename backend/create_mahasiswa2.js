const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('password123', 10);
  let m2 = await prisma.user.findUnique({ where: { email: 'mahasiswa2@test.com' } });
  if (!m2) {
    m2 = await prisma.user.create({
      data: {
        email: 'mahasiswa2@test.com',
        name: 'Mahasiswa B',
        password: hashedPassword,
        role: 'mahasiswa',
      },
    });
  }
  console.log("Mahasiswa 2 created:", m2.email);
}

main().catch(console.error).finally(() => prisma.$disconnect());
