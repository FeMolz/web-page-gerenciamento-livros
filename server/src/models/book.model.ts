import mongoose, { type HydratedDocument, Schema, type Types } from 'mongoose';
import { BOOK_STATUSES, type BookStatus } from '../types/book.types.js';

export interface IBook {
  title: string;
  authors: string[];
  isbn?: string;
  publisher?: string;
  publicationYear?: number;
  genres: string[];
  pages?: number;
  synopsis?: string;
  coverUrl: string;
  readingYear: number;
  status: BookStatus;
  isFavorite: boolean;
  rating?: number;
  userId: Types.ObjectId;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

export type BookDocument = HydratedDocument<IBook>;

const bookSchema = new Schema<IBook>(
  {
    title: {
      type: String,
      required: [true, 'Book title is required'],
      trim: true,
      index: true
    },
    authors: {
      type: [String],
      required: [true, 'At least one author is required']
    },
    isbn: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
    },
    publisher: {
      type: String,
      trim: true
    },
    publicationYear: {
      type: Number,
      validate: {
        validator: (value: number) => Number.isInteger(value),
        message: 'Publication year must be an integer'
      }
    },
    genres: {
      type: [String],
      default: []
    },
    pages: {
      type: Number,
      min: [1, 'Pages must be at least 1']
    },
    synopsis: {
      type: String,
      maxlength: [2000, 'Synopsis cannot exceed 2000 characters']
    },
    coverUrl: {
      type: String,
      default: ''
    },
    readingYear: {
      type: Number,
      required: [true, 'Reading year is required']
    },
    status: {
      type: String,
      enum: BOOK_STATUSES,
      default: 'want_to_read'
    },
    isFavorite: {
      type: Boolean,
      default: false
    },
    rating: {
      type: Number,
      min: [0, 'Rating must be at least 0'],
      max: [10, 'Rating cannot exceed 10']
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    order: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

bookSchema.index({ userId: 1, readingYear: -1 });

export const BookModel = mongoose.model<IBook>('Book', bookSchema);
