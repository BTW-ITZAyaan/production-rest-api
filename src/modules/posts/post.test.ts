import request from 'supertest';
import app from '../../app';
import { prisma } from '../../config/database';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-do-not-use-in-production-32-chars-min';

describe('Posts Module', () => {
  let userToken: string;
  let user: any;
  let postId: string;

  beforeAll(async () => {
    const userRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Post Author', email: 'author@test.com', password: 'author123' });
    user = userRes.body.user;
    userToken = jwt.sign(
      { userId: user.id, email: user.email, role: 'USER' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
  });

  afterAll(async () => {
    await prisma.post.deleteMany({ where: { authorId: user.id } });
    await prisma.user.deleteMany({ where: { email: 'author@test.com' } });
  });

  describe('POST /api/posts', () => {
    it('should create a new post', async () => {
      const res = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ title: 'Test Post', content: 'This is test content' })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body).toHaveProperty('title', 'Test Post');
      expect(res.body).toHaveProperty('content', 'This is test content');
      expect(res.body).toHaveProperty('published', false);
      expect(res.body).toHaveProperty('authorId', user.id);
      postId = res.body.id;
    });

    it('should create a published post', async () => {
      const res = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ title: 'Published Post', content: 'Published content', published: true })
        .expect(201);

      expect(res.body).toHaveProperty('published', true);
    });

    it('should reject unauthenticated request', async () => {
      const res = await request(app)
        .post('/api/posts')
        .send({ title: 'No Auth', content: 'No auth content' })
        .expect(401);

      expect(res.body).toHaveProperty('error');
    });

    it('should validate required fields', async () => {
      const res = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ content: 'Missing title' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
    });
  });

  describe('GET /api/posts', () => {
    it('should return paginated posts', async () => {
      const res = await request(app)
        .get('/api/posts')
        .expect(200);

      expect(res.body).toHaveProperty('posts');
      expect(Array.isArray(res.body.posts)).toBe(true);
      expect(res.body).toHaveProperty('pagination');
      expect(res.body.pagination).toHaveProperty('page', 1);
      expect(res.body.pagination).toHaveProperty('limit', 10);
    });

    it('should filter by published status', async () => {
      const res = await request(app)
        .get('/api/posts?published=true')
        .expect(200);

      expect(res.body.posts.every((p: any) => p.published === true)).toBe(true);
    });

    it('should support pagination params', async () => {
      const res = await request(app)
        .get('/api/posts?page=1&limit=5')
        .expect(200);

      expect(res.body.pagination).toHaveProperty('page', 1);
      expect(res.body.pagination).toHaveProperty('limit', 5);
    });
  });

  describe('GET /api/posts/:id', () => {
    it('should return post by id', async () => {
      const res = await request(app)
        .get(`/api/posts/${postId}`)
        .expect(200);

      expect(res.body).toHaveProperty('id', postId);
      expect(res.body).toHaveProperty('title', 'Test Post');
    });

    it('should return 404 for non-existent post', async () => {
      const res = await request(app)
        .get('/api/posts/non-existent-id')
        .expect(404);

      expect(res.body).toHaveProperty('error');
    });
  });

  describe('PATCH /api/posts/:id', () => {
    it('should allow author to update own post', async () => {
      const res = await request(app)
        .patch(`/api/posts/${postId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ title: 'Updated Title', published: true })
        .expect(200);

      expect(res.body).toHaveProperty('title', 'Updated Title');
      expect(res.body).toHaveProperty('published', true);
    });

    it('should reject non-author updating post', async () => {
      // Create another user
      const otherRes = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Other User', email: 'other2@test.com', password: 'other123' });
      const otherToken = jwt.sign(
        { userId: otherRes.body.user.id, email: otherRes.body.user.email, role: 'USER' },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      const res = await request(app)
        .patch(`/api/posts/${postId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .send({ title: 'Hacked Title' })
        .expect(403);

      expect(res.body).toHaveProperty('error');
    });

    it('should reject unauthenticated update', async () => {
      const res = await request(app)
        .patch(`/api/posts/${postId}`)
        .send({ title: 'No Auth' })
        .expect(401);
    });
  });

  describe('DELETE /api/posts/:id', () => {
    let deletePostId: string;

    beforeAll(async () => {
      // Create a post to delete
      const res = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ title: 'To Delete', content: 'Delete me' });
      deletePostId = res.body.id;
    });

    it('should allow author to delete own post', async () => {
      const res = await request(app)
        .delete(`/api/posts/${deletePostId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('message', 'Post deleted successfully');
    });

    it('should verify post is deleted', async () => {
      const res = await request(app)
        .get(`/api/posts/${deletePostId}`)
        .expect(404);

      expect(res.body).toHaveProperty('error');
    });

    it('should reject non-author deleting post', async () => {
      // Create another post
      const postRes = await request(app)
        .post('/api/posts')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ title: 'Another Post', content: 'Content' });
      const otherPostId = postRes.body.id;

      // Create another user
      const otherRes = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Other User 2', email: 'other3@test.com', password: 'other123' });
      const otherToken = jwt.sign(
        { userId: otherRes.body.user.id, email: otherRes.body.user.email, role: 'USER' },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      const res = await request(app)
        .delete(`/api/posts/${otherPostId}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);

      expect(res.body).toHaveProperty('error');
    });
  });
});