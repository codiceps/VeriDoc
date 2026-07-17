const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
Promise.all([
  prisma.user.count(),
  prisma.rootCa.count(),
  prisma.certificate.count(),
  prisma.document.count(),
  prisma.signature.count(),
  prisma.auditLog.count()
]).then(([u, r, c, d, s, a]) => {
  console.log('users_count:', u);
  console.log('root_ca_count:', r);
  console.log('certificates_count:', c);
  console.log('documents_count:', d);
  console.log('signatures_count:', s);
  console.log('audit_logs_count:', a);
}).catch(e => console.error(e)).finally(() => prisma.$disconnect());
