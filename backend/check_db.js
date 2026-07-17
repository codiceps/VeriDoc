const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const doc = await prisma.document.findUnique({where: {id: '4825604f-44b6-4d39-9160-98755965008f'}});
  console.log(doc);
}
main().finally(() => prisma.$disconnect());
