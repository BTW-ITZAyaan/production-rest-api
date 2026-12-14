import request from 'supertest';
import jwt from 'jsonwebtoken';

jest.mock('../src/config/database', () => ({
  prisma: {
    post: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
}));
jest.mock('../src/utils/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), http: jest.fn(), debug: jest.fn() },
}));

process.env.JWT_SECRET = 'test-secret';
process.env.RATE_LIMIT_MAX = '1000';

import app from '../src/app';
import { prisma } from '../src/config/database';

const post = prisma.post as unknown as Record<string, jest.Mock>;
const tokenFor = (userId: string, role: 'USER' | 'ADMIN' = 'USER') =>
  `Bearer ${jwt.sign({ userId, email: `${userId}@example.com`, role }, 'test-secret')}`;

beforeEach(() => jest.resetAllMocks());

it('shows only published posts to visitors, without author emails', async () => {
  post.findMany.mockResolvedValue([]);
  const res = await request(app).get('/api/posts');

  expect(res.status).toBe(200);
  const query = post.findMany.mock.calls[0][0];
  expect(query.where).toEqual({ published: true });
  expect(query.include.author.select).not.toHaveProperty('email');
});

it('also shows a user their own drafts, and caps the page size', async () => {
  post.findMany.mockResolvedValue([]);
  await request(app).get('/api/posts?limit=5000').set('Authorization', tokenFor('1'));

  const query = post.findMany.mock.calls[0][0];
  expect(query.where).toEqual({ OR: [{ published: true }, { authorId: '1' }] });
  expect(query.take).toBe(100);
});

it('requires login to create a post', async () => {
  const res = await request(app).post('/api/posts').send({ title: 'Hello' });
  expect(res.status).toBe(401);
});

it('sets the author from the token, not the request body', async () => {
  post.create.mockResolvedValue({ id: 'p1' });
  await request(app)
    .post('/api/posts')
    .set('Authorization', tokenFor('1'))
    .send({ title: 'Hello', authorId: '2' });

  expect(post.create.mock.calls[0][0].data.authorId).toBe('1');
});

it("blocks a user from changing or deleting someone else's post", async () => {
  post.findUnique.mockResolvedValue({ id: 'p1', authorId: '2' });
  const update = await request(app)
    .put('/api/posts/p1')
    .set('Authorization', tokenFor('1'))
    .send({ title: 'Mine now' });
  const remove = await request(app).delete('/api/posts/p1').set('Authorization', tokenFor('1'));

  expect(update.status).toBe(403);
  expect(remove.status).toBe(403);
  expect(post.update).not.toHaveBeenCalled();
  expect(post.delete).not.toHaveBeenCalled();
});

it('lets an admin delete any post', async () => {
  post.findUnique.mockResolvedValue({ id: 'p1', authorId: '2' });
  const res = await request(app).delete('/api/posts/p1').set('Authorization', tokenFor('9', 'ADMIN'));
  expect(res.status).toBe(200);
});
