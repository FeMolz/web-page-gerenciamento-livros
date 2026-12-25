import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../src/errors/app-error.js';
import { ERROR_CODES } from '../src/errors/error-codes.js';
import type { BookDocument } from '../src/models/book.model.js';
import type { IBookRepository } from '../src/repositories/book.repository.js';
import { BookService } from '../src/services/book.service.js';

function createMockBookRepository(): IBookRepository {
  return {
    create: vi.fn(),
    findAllByUserId: vi.fn(),
    findByIdAndUserId: vi.fn(),
    updateByIdAndUserId: vi.fn(),
    deleteByIdAndUserId: vi.fn(),
    bulkUpdateOrder: vi.fn(),
    updateReadingYear: vi.fn(),
    deleteByReadingYear: vi.fn(),
    mergeGenres: vi.fn(),
    removeGenre: vi.fn()
  };
}

describe('BookService', () => {
  it('throws BOOK_NOT_FOUND when book does not exist on getBookById', async () => {
    const repo = createMockBookRepository();
    vi.mocked(repo.findByIdAndUserId).mockResolvedValue(null);
    const service = new BookService(repo);

    await expect(
      service.getBookById('507f1f77bcf86cd799439011', '507f1f77bcf86cd799439012')
    ).rejects.toMatchObject({
      statusCode: 404,
      code: ERROR_CODES.BOOK_NOT_FOUND
    });
  });

  it('returns book when found on getBookById', async () => {
    const repo = createMockBookRepository();
    const fakeBook = { title: 'Clean Architecture' } as unknown as BookDocument;
    vi.mocked(repo.findByIdAndUserId).mockResolvedValue(fakeBook);
    const service = new BookService(repo);

    const result = await service.getBookById(
      '507f1f77bcf86cd799439011',
      '507f1f77bcf86cd799439012'
    );
    expect(result).toBe(fakeBook);
  });

  it('throws AppError BOOK_NOT_FOUND on updateBook when book is missing', async () => {
    const repo = createMockBookRepository();
    vi.mocked(repo.updateByIdAndUserId).mockResolvedValue(null);
    const service = new BookService(repo);

    await expect(
      service.updateBook(
        '507f1f77bcf86cd799439011',
        '507f1f77bcf86cd799439012',
        { isFavorite: true }
      )
    ).rejects.toBeInstanceOf(AppError);
  });

  it('delegates updateReadingYear and deleteBooksByYear with numeric years', async () => {
    const repo = createMockBookRepository();
    vi.mocked(repo.updateReadingYear).mockResolvedValue({
      matchedCount: 2,
      modifiedCount: 2
    });
    vi.mocked(repo.deleteByReadingYear).mockResolvedValue({ deletedCount: 3 });
    const service = new BookService(repo);

    const updateResult = await service.updateReadingYear('user1', 2024, 2025);
    const deleteResult = await service.deleteBooksByYear('user1', 2025);

    expect(updateResult).toEqual({ matchedCount: 2, modifiedCount: 2 });
    expect(deleteResult).toEqual({ deletedCount: 3 });
    expect(repo.updateReadingYear).toHaveBeenCalledWith('user1', 2024, 2025);
    expect(repo.deleteByReadingYear).toHaveBeenCalledWith('user1', 2025);
  });

  it('delegates mergeGenres and removeGenre to repository', async () => {
    const repo = createMockBookRepository();
    vi.mocked(repo.mergeGenres).mockResolvedValue({
      matchedCount: 4,
      modifiedCount: 4
    });
    vi.mocked(repo.removeGenre).mockResolvedValue({
      matchedCount: 2,
      modifiedCount: 2
    });
    const service = new BookService(repo);

    const mergeResult = await service.mergeGenres('user1', {
      sourceGenres: ['sci-fi', 'Ficção Científica'],
      targetGenre: 'Sci-Fi'
    });
    const removeResult = await service.removeGenre('user1', 'Obsolete');

    expect(mergeResult).toEqual({ matchedCount: 4, modifiedCount: 4 });
    expect(removeResult).toEqual({ matchedCount: 2, modifiedCount: 2 });
    expect(repo.mergeGenres).toHaveBeenCalledWith(
      'user1',
      ['sci-fi', 'Ficção Científica'],
      'Sci-Fi'
    );
    expect(repo.removeGenre).toHaveBeenCalledWith('user1', 'Obsolete');
  });
});
