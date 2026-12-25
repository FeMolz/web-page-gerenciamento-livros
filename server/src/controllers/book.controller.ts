import type { Request, Response } from 'express';
import { bookService, type BookService } from '../services/book.service.js';
import type {
  BookOrderUpdate,
  CreateBookDTO,
  MergeGenresDTO,
  UpdateBookDTO
} from '../types/book.types.js';
import {
  getAuthenticatedUserId,
  getRequiredParam
} from './controller-utils.js';

export class BookController {
  constructor(private readonly service: BookService = bookService) {}

  public createBook = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const body = req.body as CreateBookDTO;
    const createdBook = await this.service.createBook(userId, body);
    res.status(201).json(createdBook);
  };

  public getBooks = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const books = await this.service.getBooks(userId);
    res.status(200).json(books);
  };

  public getBookById = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const bookId = getRequiredParam(req, 'id');
    const book = await this.service.getBookById(userId, bookId);
    res.status(200).json(book);
  };

  public updateBook = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const bookId = getRequiredParam(req, 'id');
    const body = req.body as UpdateBookDTO;
    const updatedBook = await this.service.updateBook(userId, bookId, body);
    res.status(200).json(updatedBook);
  };

  public deleteBook = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const bookId = getRequiredParam(req, 'id');
    const deletedBook = await this.service.deleteBook(userId, bookId);
    res.status(200).json({
      message: 'Book deleted successfully.',
      book: deletedBook
    });
  };

  public reorderBooks = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const { updates } = req.body as { updates: BookOrderUpdate[] };
    await this.service.reorderBooks(userId, updates);
    res.status(200).json({
      message: 'Book order updated successfully.'
    });
  };

  public updateReadingYear = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const currentYear = Number(getRequiredParam(req, 'year'));
    const { newYear } = req.body as { newYear: number };
    const result = await this.service.updateReadingYear(
      userId,
      currentYear,
      newYear
    );
    res.status(200).json({
      message: 'Reading year updated successfully.',
      result
    });
  };

  public deleteBooksByYear = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const readingYear = Number(getRequiredParam(req, 'year'));
    const result = await this.service.deleteBooksByYear(userId, readingYear);
    res.status(200).json({
      message: 'Books for the specified year deleted successfully.',
      result
    });
  };

  public mergeGenres = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const body = req.body as MergeGenresDTO;
    const result = await this.service.mergeGenres(userId, body);
    res.status(200).json({
      message: 'Genres merged successfully.',
      result
    });
  };

  public removeGenre = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const genre = getRequiredParam(req, 'genre');
    const result = await this.service.removeGenre(userId, genre);
    res.status(200).json({
      message: 'Genre removed successfully.',
      result
    });
  };
}

export const bookController = new BookController();
