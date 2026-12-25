import { z } from 'zod';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const objectIdSchema = z
  .string()
  .regex(OBJECT_ID_REGEX, 'Invalid ObjectId format.');

export const yearStringSchema = z
  .string()
  .regex(/^\d{4}$/, 'Year must be a 4-digit number.')
  .refine(
    (value) => {
      const year = Number(value);
      return year >= 1900 && year <= 2100;
    },
    { message: 'Year must be between 1900 and 2100.' }
  );
