import request from 'supertest';
import app from '../../app';
import { prisma } from '../../config/database';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-do-not-use-in-production-32-chars-min';

describe('Users Module', () => {
  let adminToken: string;
  let userToken: string;
  let adminUser: any;
  let regularUser: any;

  beforeAll(async () => {
    // Create admin user
    const adminRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Admin User', email: 'admin@test.com', password: 'admin123', role: 'ADMIN' });
    adminUser = adminRes.body.user;
    adminToken = jwt.sign(
      { userId: adminUser.id, email: adminUser.email, role: 'ADMIN' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Create regular user
    const userRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Regular User', email: 'user@test.com', password: 'user123' });
    regularUser = userRes.body.user;
    userToken = jwt.sign(
      { userId: regularUser.id, email: regularUser.email, role: 'USER' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: ['admin@test.com', 'user@test.com'] } } });
  });

  describe('GET /api/users', () => {
    it('should return all users for admin', async () => {
      const res = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(2);
    });

    it('should reject non-admin users', async () => {
      const res = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);

      expect(res.body).toHaveProperty('error');
    });

    it('should reject unauthenticated request', async () => {
      const res = await request(app)
        .get('/api/users')
        .expect(401);
    });
  });

  describe('GET /api/users/:id', () => {
    it('should return user by id for admin', async () => {
      const res = await request(app)
        .get(`/api/users/${regularUser.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('id', regularUser.id);
      expect(res.body).toHaveProperty('email', regularUser.email);
    });

    it('should allow user to view own profile', async () => {
      const res = await request(app)
        .get(`/api/users/${regularUser.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('id', regularUser.id);
    });

    it('should reject user viewing another user', async () => {
      // Create another user
      const otherRes = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Other User', email: 'other@test.com', password: 'other123' });
      const otherToken = jwt.sign(
        { userId: otherRes.body.user.id, email: otherRes.body.user.email, role: 'USER' },
        JWT_SECRET,
        { expiresIn: '1h' }
      );

      const res = await request(app)
        .get(`/api/users/${regularUser.id}`)
        .set('Authorization', `Bearer ${otherToken}`)
        .expect(403);

      expect(res.body).toHaveProperty('error');
    });

    it('should return 404 for non-existent user', async () => {
      const res = await request(app)
        .get('/api/users/non-existent-id')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(res.body).toHaveProperty('error');
    });
  });

  describe('PATCH /api/users/:id', () => {
    it('should allow user to update own profile', async () => {
      const res = await request(app)
        .patch(`/api/users/${regularUser.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Updated Name' })
        .expect(200);

      expect(res.body).toHaveProperty('name', 'Updated Name');
      expect(res.body).toHaveProperty('email', regularUser.email);
    });

    it('should reject updating another user', async () => {
      const res = await request(app)
        .patch(`/api/users/${adminUser.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' })
        .expect(403);

      expect(res.body).toHaveProperty('error');
    });
  });

  describe('PATCH /api/users/:id/role', () => {
    it('should allow admin to change user role', async () => {
      const res = await request(app)
        .patch(`/api/users/${regularUser.id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'ADMIN' })
        .expect(200);

      expect(res.body).toHaveProperty('role', 'ADMIN');
    });

    it('should reject non-admin changing roles', async () => {
      const res = await request(app)
        .patch(`/api/users/${adminUser.id}/role`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ role: 'USER' })
        .expect(403);

      expect(res.body).toHaveProperty('error');
    });

    it('should reject invalid role', async () => {
      const res = await request(app)
        .patch(`/api/users/${regularUser.id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'INVALID' })
        .expect(400);

      expect(res.body).toHaveProperty('error');
    });
  });

  describe('DELETE /api/users/:id', () => {
    it('should allow admin to delete user', async () => {
      // Create a user to delete
      const toDelete = await request(app)
        .post('/api/auth/register')
        .send({ name: 'To Delete', email: 'todelete@test.com', password: 'delete123' });

      const res = await request(app)
        .delete(`/api/users/${toDelete.body.user.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('message', 'User deleted successfully');

      // Verify deletion
      const getRes = await request(app)
        .get(`/api/users/${toDelete.body.user.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);
    });

    it('should reject non-admin deleting users', async () => {
      const res = await request(app)
        .delete(`/api/users/${adminUser.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);

      expect(res.body).toHaveProperty('error');
    });
  });
});