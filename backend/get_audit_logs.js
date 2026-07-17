const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const logs = await prisma.auditLog.findMany({
    where: {
      action: {
        in: ['VERIFY_FORWARD', 'VERIFY_REJECT']
      }
    },
    select: {
      actor_id: true,
      action: true,
      entity_id: true,
      timestamp: true,
      details: true
    }
  });
  console.log("=== RAW QUERY AUDIT LOG ===");
  console.log(JSON.stringify(logs, null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
