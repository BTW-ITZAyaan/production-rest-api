import { z } from 'zod';

const email = z.string().trim().toLowerCase().email('Invalid email address');

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email,
    // bcrypt ignores everything after 72 bytes
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .refine((value) => Buffer.byteLength(value) <= 72, 'Password must be at most 72 bytes'),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email,
    password: z.string().min(1, 'Password is required'),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
