import { Response, NextFunction, Request } from 'express';
import { prisma } from '../../config/database';
import { authenticate } from '../../middlewares/auth.middleware';
import { CreatePostInput, UpdatePostInput } from './post.validation';

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    role: 'USER' | 'ADMIN';
  };
}

export async function getPosts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const posts = await prisma.post.findMany({
      include: {
        author: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ posts });
  } catch (error) {
    next(error);
  }
}

export async function getPostById(req: Request<{ id: string }>, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: {
          select: { id: true, name: true, email: true },
        },
      },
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

export async function createPost(req: AuthenticatedRequest<{}, {}, CreatePostInput>, res: Response, next: NextFunction): Promise<void> {
  try {
    const { title, content, published } = req.body;
    const userId = req.user!.userId;

    const post = await prisma.post.create({
      data: {
        title,
        content,
        published: published ?? false,
        authorId: userId,
      },
      include: {
        author: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    res.status(201).json({ message: 'Post created successfully', post });
  } catch (error) {
    next(error);
  }
}

export async function updatePost(req: AuthenticatedRequest<{ id: string }, {}, UpdatePostInput>, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const { title, content, published } = req.body;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const post = await prisma.post.findUnique({ where: { id } });
    if (!post) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }

    if (post.authorId !== userId && userRole !== 'ADMIN') {
      res.status(403).json({ error: 'Forbidden: You can only update your own posts' });
      return;
    }

    const updatedPost = await prisma.post.update({
      where: { id },
      data: {
        title: title ?? post.title,
        content: content ?? post.content,
        published: published ?? post.published,
      },
      include: {
        author: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    res.json({ message: 'Post updated successfully', post: updatedPost });
  } catch (error) {
    next(error);
  }
}

export async function deletePost(req: AuthenticatedRequest<{ id: string }>, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const post = await prisma.post.findUnique({ where: { id } });
    if (!post) {
      res.status(404).json({ error: 'Post not found' });
      return;
    }

    if (post.authorId !== userId && userRole !== 'ADMIN') {
      res.status(403).json({ error: 'Forbidden: You can only delete your own posts' });
      return;
    }

    await prisma.post.delete({ where: { id } });

    res.json({ message: 'Post deleted successfully' });
  } catch (error) {
    next(error);
  }
}
