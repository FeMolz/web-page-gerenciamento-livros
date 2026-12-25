import { Router } from 'express';
import { bookController } from '../controllers/book.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';
import {
  bookIdParamSchema,
  createBookSchema,
  genreParamSchema,
  mergeGenresSchema,
  reorderBooksSchema,
  updateBookSchema,
  updateReadingYearSchema,
  yearParamSchema
} from '../schemas/book.schema.js';

const router = Router();

router.use(authMiddleware);

router.get('/', bookController.getBooks);
router.post(
  '/',
  validateRequest({ body: createBookSchema }),
  bookController.createBook
);

router.patch(
  '/reorder',
  validateRequest({ body: reorderBooksSchema }),
  bookController.reorderBooks
);

router.patch(
  '/years/:year',
  validateRequest({ params: yearParamSchema, body: updateReadingYearSchema }),
  bookController.updateReadingYear
);

router.delete(
  '/years/:year',
  validateRequest({ params: yearParamSchema }),
  bookController.deleteBooksByYear
);

router.patch(
  '/genres/merge',
  validateRequest({ body: mergeGenresSchema }),
  bookController.mergeGenres
);

router.delete(
  '/genres/:genre',
  validateRequest({ params: genreParamSchema }),
  bookController.removeGenre
);

router.get(
  '/:id',
  validateRequest({ params: bookIdParamSchema }),
  bookController.getBookById
);

router.patch(
  '/:id',
  validateRequest({ params: bookIdParamSchema, body: updateBookSchema }),
  bookController.updateBook
);

router.delete(
  '/:id',
  validateRequest({ params: bookIdParamSchema }),
  bookController.deleteBook
);

export default router;
