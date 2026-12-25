import { z } from 'zod';
import { BOOK_STATUSES } from '../types/book.types.js';
import { objectIdSchema, yearStringSchema } from './common.schema.js';

const optionalTrimmedString = z.preprocess(
  (value) => {
    if (typeof value === 'string' && value.trim() === '') {
      return undefined;
    }
    return value;
  },
  z.string().trim().optional()
);

const optionalNumber = (schema: z.ZodType<number>) =>
  z.preprocess((value) => {
    if (value === '' || value === null || value === undefined) {
      return undefined;
    }
    return value;
  }, z.coerce.number().pipe(schema).optional());

const optionalCoverUrl = z.preprocess(
  (value) => {
    if (value === null || value === undefined) {
      return undefined;
    }
    if (typeof value === 'string' && value.trim() === '') {
      return '';
    }
    return value;
  },
  z
    .union([z.literal(''), z.string().trim().url('Cover URL must be a valid URL.')])
    .optional()
);

const currentMaxPublicationYear = (): number => new Date().getFullYear() + 1;

export const createBookSchema = z.object({
  title: z.string().trim().min(1, 'Book title is required.'),
  authors: z
    .array(z.string().trim().min(1, 'Author name cannot be empty.'))
    .min(1, 'At least one author is required.'),
  isbn: optionalTrimmedString,
  publisher: optionalTrimmedString,
  publicationYear: optionalNumber(
    z
      .number()
      .int('Publication year must be an integer.')
      .min(1000, 'Publication year must be at least 1000.')
      .refine((year) => year <= currentMaxPublicationYear(), {
        message: 'Publication year cannot be in the distant future.'
      })
  ),
  genres: z
    .array(z.string().trim())
    .transform((items) => items.filter((item) => item.length > 0))
    .optional()
    .default([]),
  pages: optionalNumber(
    z
      .number()
      .int('Pages must be an integer.')
      .min(1, 'Pages must be at least 1.')
  ),
  synopsis: z
    .string()
    .trim()
    .max(2000, 'Synopsis cannot exceed 2000 characters.')
    .optional(),
  coverUrl: optionalCoverUrl,
  readingYear: z.coerce
    .number()
    .int('Reading year must be an integer.')
    .min(1900, 'Reading year must be at least 1900.')
    .max(2100, 'Reading year cannot exceed 2100.'),
  status: z.enum(BOOK_STATUSES).optional().default('want_to_read'),
  isFavorite: z.boolean().optional(),
  rating: optionalNumber(
    z
      .number()
      .min(0, 'Rating must be at least 0.')
      .max(10, 'Rating cannot exceed 10.')
  ),
  order: optionalNumber(
    z
      .number()
      .int('Order must be an integer.')
      .min(0, 'Order must be non-negative.')
  )
});

export const updateBookSchema = z
  .object({
    title: z.string().trim().min(1, 'Book title cannot be empty.').optional(),
    authors: z
      .array(z.string().trim().min(1, 'Author name cannot be empty.'))
      .min(1, 'At least one author is required.')
      .optional(),
    isbn: optionalTrimmedString,
    publisher: optionalTrimmedString,
    publicationYear: optionalNumber(
      z
        .number()
        .int('Publication year must be an integer.')
        .min(1000, 'Publication year must be at least 1000.')
        .refine((year) => year <= currentMaxPublicationYear(), {
          message: 'Publication year cannot be in the distant future.'
        })
    ),
    genres: z
      .array(z.string().trim())
      .transform((items) => items.filter((item) => item.length > 0))
      .optional(),
    pages: optionalNumber(
      z
        .number()
        .int('Pages must be an integer.')
        .min(1, 'Pages must be at least 1.')
    ),
    synopsis: z
      .string()
      .trim()
      .max(2000, 'Synopsis cannot exceed 2000 characters.')
      .optional(),
    coverUrl: optionalCoverUrl,
    readingYear: z.coerce
      .number()
      .int('Reading year must be an integer.')
      .min(1900, 'Reading year must be at least 1900.')
      .max(2100, 'Reading year cannot exceed 2100.')
      .optional(),
    status: z.enum(BOOK_STATUSES).optional(),
    isFavorite: z.boolean().optional(),
    rating: optionalNumber(
      z
        .number()
        .min(0, 'Rating must be at least 0.')
        .max(10, 'Rating cannot exceed 10.')
    ),
    order: optionalNumber(
      z
        .number()
        .int('Order must be an integer.')
        .min(0, 'Order must be non-negative.')
    )
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.'
  });

export const bookIdParamSchema = z.object({
  id: objectIdSchema
});

export const yearParamSchema = z.object({
  year: yearStringSchema
});

export const reorderBooksSchema = z.object({
  updates: z
    .array(
      z.object({
        id: objectIdSchema,
        order: z.number().int().min(0)
      })
    )
    .min(1, 'At least one book order update is required.')
});

export const updateReadingYearSchema = z.object({
  newYear: z.coerce
    .number()
    .int('New year must be an integer.')
    .min(1900, 'New year must be at least 1900.')
    .max(2100, 'New year cannot exceed 2100.')
});
