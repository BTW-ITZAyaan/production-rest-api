import '../config/env';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/database';
import { registerSchema } from '../modules/auth/auth.validation';

async function main(): Promise<void> {
  const { body } = registerSchema.parse({
    body: {
      name: process.env.ADMIN_NAME || 'Admin',
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    },
  });

  const passwordHash = await bcrypt.hash(body.password, 10);

  // The password is reset too, so an account someone else registered first is not promoted as is
  await prisma.user.upsert({
    where: { email: body.email },
    update: { role: 'ADMIN', passwordHash },
    create: { name: body.name, email: body.email, passwordHash, role: 'ADMIN' },
  });

  console.log(`Admin ready: ${body.email}`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
