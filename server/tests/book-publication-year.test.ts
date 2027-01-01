import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { formatPublicationYear } from '../../client/js/utils/dom.js';
import { BookModel } from '../src/models/book.model.js';
import { createBookSchema, updateBookSchema } from '../src/schemas/book.schema.js';

describe('Publication Year Validation & Formatting', () => {
  const baseBookPayload = {
    title: 'The Republic',
    authors: ['Plato'],
    readingYear: 2026
  };

  describe('Zod schemas (createBookSchema & updateBookSchema)', () => {
    it('accepts negative publication years and years greater than 2100 on creation', () => {
      const negativeResult = createBookSchema.safeParse({
        ...baseBookPayload,
        publicationYear: -380
      });
      const negativeStringResult = createBookSchema.safeParse({
        ...baseBookPayload,
        publicationYear: '-44'
      });
      const futureResult = createBookSchema.safeParse({
        ...baseBookPayload,
        publicationYear: 2500
      });
      const zeroResult = createBookSchema.safeParse({
        ...baseBookPayload,
        publicationYear: 0
      });

      expect(negativeResult.success).toBe(true);
      expect(negativeResult.success && negativeResult.data.publicationYear).toBe(-380);
      expect(negativeStringResult.success).toBe(true);
      expect(negativeStringResult.success && negativeStringResult.data.publicationYear).toBe(-44);
      expect(futureResult.success).toBe(true);
      expect(futureResult.success && futureResult.data.publicationYear).toBe(2500);
      expect(zeroResult.success).toBe(true);
      expect(zeroResult.success && zeroResult.data.publicationYear).toBe(0);
    });

    it('accepts negative publication years and years greater than 2100 on update', () => {
      const negativeUpdate = updateBookSchema.safeParse({ publicationYear: -500 });
      const futureUpdate = updateBookSchema.safeParse({ publicationYear: 3001 });

      expect(negativeUpdate.success).toBe(true);
      expect(negativeUpdate.success && negativeUpdate.data.publicationYear).toBe(-500);
      expect(futureUpdate.success).toBe(true);
      expect(futureUpdate.success && futureUpdate.data.publicationYear).toBe(3001);
    });

    it('treats empty or whitespace-only publicationYear as undefined', () => {
      const emptyResult = createBookSchema.safeParse({
        ...baseBookPayload,
        publicationYear: ''
      });
      const whitespaceResult = createBookSchema.safeParse({
        ...baseBookPayload,
        publicationYear: '   '
      });

      expect(emptyResult.success).toBe(true);
      expect(emptyResult.success && emptyResult.data.publicationYear).toBeUndefined();
      expect(whitespaceResult.success).toBe(true);
      expect(whitespaceResult.success && whitespaceResult.data.publicationYear).toBeUndefined();
    });

    it('rejects non-integer and non-numeric publication years', () => {
      const decimalCreate = createBookSchema.safeParse({
        ...baseBookPayload,
        publicationYear: 2024.5
      });
      const negativeDecimalUpdate = updateBookSchema.safeParse({
        publicationYear: -12.3
      });
      const invalidStringCreate = createBookSchema.safeParse({
        ...baseBookPayload,
        publicationYear: 'ancient'
      });

      expect(decimalCreate.success).toBe(false);
      expect(negativeDecimalUpdate.success).toBe(false);
      expect(invalidStringCreate.success).toBe(false);
    });
  });

  describe('Mongoose BookModel validation', () => {
    const validModelFields = {
      title: 'The Iliad',
      authors: ['Homer'],
      readingYear: 2026,
      userId: new Types.ObjectId()
    };

    it('accepts negative publication years and years greater than 2100', () => {
      const ancientBook = new BookModel({
        ...validModelFields,
        publicationYear: -750
      });
      const futureBook = new BookModel({
        ...validModelFields,
        publicationYear: 2525
      });

      expect(ancientBook.validateSync()).toBeUndefined();
      expect(futureBook.validateSync()).toBeUndefined();
    });

    it('rejects decimal publication years', () => {
      const invalidBook = new BookModel({
        ...validModelFields,
        publicationYear: -10.5
      });

      const error = invalidBook.validateSync();
      expect(error?.errors.publicationYear).toBeDefined();
    });
  });

  describe('Frontend formatPublicationYear helper', () => {
    it('formats negative years with "a.c." and leaves positive years without "d.c."', () => {
      expect(formatPublicationYear(-380)).toBe('380 a.c.');
      expect(formatPublicationYear('-1')).toBe('1 a.c.');
      expect(formatPublicationYear(2017)).toBe('2017');
      expect(formatPublicationYear(2500)).toBe('2500');
      expect(formatPublicationYear(0)).toBe('0');
    });

    it('returns an empty string for empty or invalid values', () => {
      expect(formatPublicationYear(null)).toBe('');
      expect(formatPublicationYear(undefined)).toBe('');
      expect(formatPublicationYear('')).toBe('');
      expect(formatPublicationYear('   ')).toBe('');
      expect(formatPublicationYear(Number.NaN)).toBe('');
    });
  });
});
