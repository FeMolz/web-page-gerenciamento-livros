import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';
import type { BookDocument } from '../models/book.model.js';
import {
  bookRepository,
  type IBookRepository
} from '../repositories/book.repository.js';
import type {
  BatchGenreUpdateResult,
  BookOrderUpdate,
  CreateBookDTO,
  DeleteBooksByYearResult,
  MergeGenresDTO,
  UpdateBookDTO,
  UpdateReadingYearResult
} from '../types/book.types.js';

export class BookService {
  constructor(private readonly books: IBookRepository = bookRepository) {}

  public async createBook(
    userId: string,
    data: CreateBookDTO
  ): Promise<BookDocument> {
    return this.books.create(userId, data);
  }

  public async getBooks(userId: string): Promise<BookDocument[]> {
    return this.books.findAllByUserId(userId);
  }

  public async getBookById(
    userId: string,
    bookId: string
  ): Promise<BookDocument> {
    const book = await this.books.findByIdAndUserId(bookId, userId);

    if (!book) {
      throw new AppError(
        404,
        ERROR_CODES.BOOK_NOT_FOUND,
        'Book with the specified ID was not found.'
      );
    }

    return book;
  }

  public async updateBook(
    userId: string,
    bookId: string,
    data: UpdateBookDTO
  ): Promise<BookDocument> {
    const updatedBook = await this.books.updateByIdAndUserId(
      bookId,
      userId,
      data
    );

    if (!updatedBook) {
      throw new AppError(
        404,
        ERROR_CODES.BOOK_NOT_FOUND,
        'Book with the specified ID was not found.'
      );
    }

    return updatedBook;
  }

  public async deleteBook(
    userId: string,
    bookId: string
  ): Promise<BookDocument> {
    const deletedBook = await this.books.deleteByIdAndUserId(bookId, userId);

    if (!deletedBook) {
      throw new AppError(
        404,
        ERROR_CODES.BOOK_NOT_FOUND,
        'Book with the specified ID was not found.'
      );
    }

    return deletedBook;
  }

  public async reorderBooks(
    userId: string,
    updates: BookOrderUpdate[]
  ): Promise<void> {
    await this.books.bulkUpdateOrder(userId, updates);
  }

  public async updateReadingYear(
    userId: string,
    currentYear: number,
    newYear: number
  ): Promise<UpdateReadingYearResult> {
    return this.books.updateReadingYear(userId, currentYear, newYear);
  }

  public async deleteBooksByYear(
    userId: string,
    readingYear: number
  ): Promise<DeleteBooksByYearResult> {
    return this.books.deleteByReadingYear(userId, readingYear);
  }

  public async mergeGenres(
    userId: string,
    data: MergeGenresDTO
  ): Promise<BatchGenreUpdateResult> {
    return this.books.mergeGenres(userId, data.sourceGenres, data.targetGenre);
  }

  public async removeGenre(
    userId: string,
    genre: string
  ): Promise<BatchGenreUpdateResult> {
    return this.books.removeGenre(userId, genre);
  }
}

export const bookService = new BookService();
