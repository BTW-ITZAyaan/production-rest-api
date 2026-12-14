import { Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database';
import { AuthRequest } from '../../middlewares/auth.middleware';

// Never include the email: posts can be read without logging in
const include = { author: { select: { id: true, name: true } } };

// Drafts are visible to their author and to admins only
function visibleTo(user: AuthRequest['user']): Prisma.PostWhereInput {
  if (user?.role === 'ADMIN') return {};
  if (user) return { OR: [{ published: true }, { authorId: user.userId }] };
  return { published: true };
}

export async function getPosts(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(req.query.limit)) || 20));

    const posts = await prisma.post.findMany({
      where: visibleTo(req.user),
      include,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });
    res.json({ posts, page, limit });
  } catch (error) {
    next(error);
  }
}

export async function getPostById(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const post = await prisma.post.findFirst({
      where: { AND: [{ id: req.params.id }, visibleTo(req.user)] },
      include,
    });

    if (!post) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }

    res.json({ post });
  } catch (error) {
    next(error);
  }
}

export async function createPost(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { title, content, published } = req.body;

    const post = await prisma.post.create({
      data: { title, content, published: published ?? false, authorId: req.user!.userId },
      include,
    });

    res.status(201).json({ message: 'Post created successfully', post });
  } catch (error) {
    next(error);
  }
}

// Sends the error response itself and returns false if the user may not change the post
async function canModify(req: AuthRequest, res: Response): Promise<boolean> {
  const post = await prisma.post.findUnique({ where: { id: req.params.id } });
  if (!post) {
    res.status(404).json({ error: 'Post not found' });
    return false;
  }
  if (post.authorId !== req.user!.userId && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Forbidden: You can only change your own posts' });
    return false;
  }
  return true;
}

export async function updatePost(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!(await canModify(req, res))) return;

    const { title, content, published } = req.body;
    const post = await prisma.post.update({
      where: { id: req.params.id },
      data: { title, content, published },
      include,
    });

    res.json({ message: 'Post updated successfully', post });
  } catch (error) {
    next(error);
  }
}

export async function deletePost(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!(await canModify(req, res))) return;

    await prisma.post.delete({ where: { id: req.params.id } });
    res.json({ message: 'Post deleted successfully' });
  } catch (error) {
    next(error);
  }
}
