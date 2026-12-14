import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import path from 'path';

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-do-not-use-in-production-32-chars-min';
process.env.JWT_EXPIRES_IN = '1h';
process.env.DATABASE_URL = 'file:./test.db';
process.env.RATE_LIMIT_MAX = '1000';

// Global Prisma client for tests
const prisma = new PrismaClient({
  log: ['error', 'warn'],
});

// Run prisma db push to create tables before tests
try {
  execSync('npx prisma db push --force-reset', {
    cwd: path.resolve(__dirname, '.'),
    stdio: 'inherit',
    env: {
        ...process.env,
        DATABASE_URL: 'file:./test.db',
        PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION: 'Yes, proceed'
    },
  });
} catch (error) {
  console.error('Failed to push database schema:', error);
  throw error;
}

// Clean up test database before each test suite
beforeAll(async () => {
  // Delete all data in correct order (foreign keys)
  await prisma.post.deleteMany();
  await prisma.user.deleteMany();
});

// Clean up after all tests
afterAll(async () => {
  await prisma.$disconnect();
});

// Export for use in tests if needed
export { prisma };