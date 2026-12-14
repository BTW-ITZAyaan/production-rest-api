import 'dotenv/config';

const EXAMPLE_SECRET = 'super-secret-jwt-key-change-in-production-12345';

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }
  if (process.env.NODE_ENV === 'production' && (secret === EXAMPLE_SECRET || secret.length < 32)) {
    throw new Error('JWT_SECRET must be a private value of at least 32 characters in production');
  }
  return secret;
}
