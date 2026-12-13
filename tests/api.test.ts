import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';

jest.mock('../src/config/database', () => ({
  prisma: { user: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn() } },
}));
jest.mock('../src/utils/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), http: jest.fn(), debug: jest.fn() },
}));

process.env.JWT_SECRET = 'test-secret';
process.env.RATE_LIMIT_MAX = '1000';

import app from '../src/app';
import { prisma } from '../src/config/database';

const findUnique = prisma.user.findUnique as jest.Mock;
const create = prisma.user.create as jest.Mock;

const tokenFor = (userId: string, role: 'USER' | 'ADMIN') =>
  `Bearer ${jwt.sign({ userId, email: `${userId}@example.com`, role }, 'test-secret')}`;

beforeEach(() => jest.resetAllMocks());

describe('register', () => {
  it('ignores a requested ADMIN role and normalises the email', async () => {
    create.mockResolvedValue({ id: '1' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Eve', email: '  Eve@Example.COM ', password: 'secret123', role: 'ADMIN' });

    expect(res.status).toBe(201);
    expect(create.mock.calls[0][0].data).not.toHaveProperty('role');
    expect(create.mock.calls[0][0].data.email).toBe('eve@example.com');
  });

  it('returns 409 when a concurrent request takes the email first', async () => {
    create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: '6' })
    );
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Eve', email: 'eve@example.com', password: 'secret123' });

    expect(res.status).toBe(409);
  });

  it('rejects passwords longer than bcrypt can use', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Eve', email: 'eve@example.com', password: 'x'.repeat(73) });

    expect(res.status).toBe(400);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send('{bad');

    expect(res.status).toBe(400);
  });
});

describe('login', () => {
  it('returns a token for the right password', async () => {
    findUnique.mockResolvedValue({
      id: '1',
      email: 'a@example.com',
      role: 'USER',
      passwordHash: await bcrypt.hash('secret123', 4),
    });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'A@example.com', password: 'secret123' });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });
});

describe('users', () => {
  it('rejects a bad token with 401', async () => {
    const res = await request(app).get('/api/users/1').set('Authorization', 'Bearer nope');
    expect(res.status).toBe(401);
  });

  it('keeps the user list admin only', async () => {
    const res = await request(app).get('/api/users').set('Authorization', tokenFor('1', 'USER'));
    expect(res.status).toBe(403);
  });

  it("blocks a user from reading someone else's profile", async () => {
    const res = await request(app).get('/api/users/2').set('Authorization', tokenFor('1', 'USER'));
    expect(res.status).toBe(403);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it.each([
    ['1', 'USER' as const],
    ['9', 'ADMIN' as const],
  ])('lets user %s (%s) read profile 1', async (userId, role) => {
    findUnique.mockResolvedValue({ id: '1' });
    const res = await request(app).get('/api/users/1').set('Authorization', tokenFor(userId, role));
    expect(res.status).toBe(200);
  });
});

it('documents the routes', async () => {
  const spec = (await import('../src/swagger/docs')).default as { paths: object };
  expect(Object.keys(spec.paths)).toEqual(
    expect.arrayContaining(['/api/auth/register', '/api/auth/login', '/api/users', '/api/users/{id}'])
  );
});
