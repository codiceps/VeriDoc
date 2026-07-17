const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  try {
    const tables = await prisma.$queryRaw`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public'
    `;
    console.log('Tables:', tables.map(t => t.table_name));

    if (tables.some(t => t.table_name === 'users')) {
      const users = await prisma.$queryRaw`SELECT id, email, name, role, password FROM users`;
      console.log('Users:', JSON.stringify(users, null, 2));
    }

    await prisma.$disconnect();
  } catch (e) {
    console.error('Error:', e.message);
    await prisma.$disconnect();
  }
}
main();
