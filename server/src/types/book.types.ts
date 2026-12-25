export const BOOK_STATUSES = [
  'want_to_read',
  'reading',
  'read',
  'abandoned'
] as const;

export type BookStatus = (typeof BOOK_STATUSES)[number];

export interface CreateBookDTO {
  title: string;
  authors: string[];
  isbn?: string;
  publisher?: string;
  publicationYear?: number;
  genres?: string[];
  pages?: number;
  synopsis?: string;
  coverUrl?: string;
  readingYear: number;
  status?: BookStatus;
  isFavorite?: boolean;
  rating?: number;
  order?: number;
}

export type UpdateBookDTO = Partial<CreateBookDTO>;

export interface BookOrderUpdate {
  id: string;
  order: number;
}

export interface UpdateReadingYearResult {
  matchedCount: number;
  modifiedCount: number;
}

export interface DeleteBooksByYearResult {
  deletedCount: number;
}

export interface MergeGenresDTO {
  sourceGenres: string[];
  targetGenre: string;
}

export interface BatchGenreUpdateResult {
  matchedCount: number;
  modifiedCount: number;
}
