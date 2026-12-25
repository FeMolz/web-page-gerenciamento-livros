import { z } from 'zod';

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Name must be at least 3 characters long.')
    .max(255, 'Name cannot exceed 255 characters.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid email format.')
    .max(255, 'Email cannot exceed 255 characters.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters long.')
    .max(128, 'Password cannot exceed 128 characters.')
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email format.'),
  password: z.string().min(1, 'Password is required.')
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email format.')
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email format.'),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Reset code must be a 6-digit number.'),
  newPassword: z
    .string()
    .min(6, 'New password must be at least 6 characters long.')
    .max(128, 'New password cannot exceed 128 characters.')
});
