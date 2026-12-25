import { Types } from 'mongoose';
import { BookModel, type BookDocument } from '../models/book.model.js';
import type {
  BatchGenreUpdateResult,
  BookOrderUpdate,
  CreateBookDTO,
  DeleteBooksByYearResult,
  UpdateBookDTO,
  UpdateReadingYearResult
} from '../types/book.types.js';
import {
  applyGenreMerge,
  applyGenreRemoval
} from '../utils/genre-normalizer.js';

export interface IBookRepository {
  create(userId: string, data: CreateBookDTO): Promise<BookDocument>;
  findAllByUserId(userId: string): Promise<BookDocument[]>;
  findByIdAndUserId(bookId: string, userId: string): Promise<BookDocument | null>;
  updateByIdAndUserId(
    bookId: string,
    userId: string,
    data: UpdateBookDTO
  ): Promise<BookDocument | null>;
  deleteByIdAndUserId(bookId: string, userId: string): Promise<BookDocument | null>;
  bulkUpdateOrder(userId: string, updates: BookOrderUpdate[]): Promise<void>;
  updateReadingYear(
    userId: string,
    currentYear: number,
    newYear: number
  ): Promise<UpdateReadingYearResult>;
  deleteByReadingYear(
    userId: string,
    readingYear: number
  ): Promise<DeleteBooksByYearResult>;
  mergeGenres(
    userId: string,
    sourceGenres: string[],
    targetGenre: string
  ): Promise<BatchGenreUpdateResult>;
  removeGenre(
    userId: string,
    genre: string
  ): Promise<BatchGenreUpdateResult>;
}

function stripUndefinedFields<T extends object>(input: T): Partial<T> {
  const cleaned: Partial<T> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      cleaned[key as keyof T] = value as T[keyof T];
    }
  }
  return cleaned;
}

export class BookRepository implements IBookRepository {
  public async create(userId: string, data: CreateBookDTO): Promise<BookDocument> {
    const cleanedData = stripUndefinedFields(data);
    return BookModel.create({
      ...cleanedData,
      userId: new Types.ObjectId(userId)
    });
  }

  public async findAllByUserId(userId: string): Promise<BookDocument[]> {
    return BookModel.find({ userId }).sort({ createdAt: -1 });
  }

  public async findByIdAndUserId(
    bookId: string,
    userId: string
  ): Promise<BookDocument | null> {
    return BookModel.findOne({ _id: bookId, userId });
  }

  public async updateByIdAndUserId(
    bookId: string,
    userId: string,
    data: UpdateBookDTO
  ): Promise<BookDocument | null> {
    const cleanedData = stripUndefinedFields(data);
    return BookModel.findOneAndUpdate(
      { _id: bookId, userId },
      { $set: cleanedData },
      {
        new: true,
        runValidators: true
      }
    );
  }

  public async deleteByIdAndUserId(
    bookId: string,
    userId: string
  ): Promise<BookDocument | null> {
    return BookModel.findOneAndDelete({ _id: bookId, userId });
  }

  public async bulkUpdateOrder(
    userId: string,
    updates: BookOrderUpdate[]
  ): Promise<void> {
    const bulkOperations = updates.map((item) => ({
      updateOne: {
        filter: { _id: new Types.ObjectId(item.id), userId: new Types.ObjectId(userId) },
        update: { $set: { order: item.order } }
      }
    }));

    if (bulkOperations.length > 0) {
      await BookModel.bulkWrite(bulkOperations);
    }
  }

  public async updateReadingYear(
    userId: string,
    currentYear: number,
    newYear: number
  ): Promise<UpdateReadingYearResult> {
    const result = await BookModel.updateMany(
      { readingYear: currentYear, userId },
      { $set: { readingYear: newYear } }
    );

    return {
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount
    };
  }

  public async deleteByReadingYear(
    userId: string,
    readingYear: number
  ): Promise<DeleteBooksByYearResult> {
    const result = await BookModel.deleteMany({ readingYear, userId });
    return {
      deletedCount: result.deletedCount
    };
  }

  public async mergeGenres(
    userId: string,
    sourceGenres: string[],
    targetGenre: string
  ): Promise<BatchGenreUpdateResult> {
    const userBooks = await BookModel.find({
      userId,
      genres: { $exists: true, $ne: [] }
    })
      .select('_id genres')
      .lean();

    const bulkOperations: Array<{
      updateOne: {
        filter: { _id: Types.ObjectId };
        update: { $set: { genres: string[] } };
      };
    }> = [];

    for (const book of userBooks) {
      const currentGenres = Array.isArray(book.genres) ? book.genres : [];
      const { genres, changed } = applyGenreMerge(
        currentGenres,
        sourceGenres,
        targetGenre
      );

      if (changed) {
        bulkOperations.push({
          updateOne: {
            filter: { _id: book._id },
            update: { $set: { genres } }
          }
        });
      }
    }

    if (bulkOperations.length === 0) {
      return { matchedCount: 0, modifiedCount: 0 };
    }

    const result = await BookModel.bulkWrite(bulkOperations);
    return {
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount
    };
  }

  public async removeGenre(
    userId: string,
    genre: string
  ): Promise<BatchGenreUpdateResult> {
    const userBooks = await BookModel.find({
      userId,
      genres: { $exists: true, $ne: [] }
    })
      .select('_id genres')
      .lean();

    const bulkOperations: Array<{
      updateOne: {
        filter: { _id: Types.ObjectId };
        update: { $set: { genres: string[] } };
      };
    }> = [];

    for (const book of userBooks) {
      const currentGenres = Array.isArray(book.genres) ? book.genres : [];
      const { genres, changed } = applyGenreRemoval(currentGenres, genre);

      if (changed) {
        bulkOperations.push({
          updateOne: {
            filter: { _id: book._id },
            update: { $set: { genres } }
          }
        });
      }
    }

    if (bulkOperations.length === 0) {
      return { matchedCount: 0, modifiedCount: 0 };
    }

    const result = await BookModel.bulkWrite(bulkOperations);
    return {
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount
    };
  }
}

export const bookRepository = new BookRepository();
