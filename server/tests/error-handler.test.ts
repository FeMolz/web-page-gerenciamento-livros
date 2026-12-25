import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AppError } from '../src/errors/app-error.js';
import { ERROR_CODES } from '../src/errors/error-codes.js';
import { errorHandlerMiddleware } from '../src/middlewares/error-handler.middleware.js';

function buildTestApp(errorFactory: () => unknown) {
  const app = express();
  app.get('/test', (_req, _res, next) => {
    next(errorFactory());
  });
  app.use(errorHandlerMiddleware);
  return app;
}

describe('errorHandlerMiddleware', () => {
  it('formats AppError with null details by default', async () => {
    const app = buildTestApp(
      () =>
        new AppError(
          404,
          ERROR_CODES.BOOK_NOT_FOUND,
          'Book with the specified ID was not found.'
        )
    );

    const response = await request(app).get('/test');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'BOOK_NOT_FOUND',
        message: 'Book with the specified ID was not found.',
        details: null
      }
    });
  });

  it('formats ZodError as 400 VALIDATION_ERROR with issue details', async () => {
    const schema = z.object({ title: z.string().min(1) });
    let capturedError: unknown;
    try {
      schema.parse({ title: '' });
    } catch (error) {
      capturedError = error;
    }

    const app = buildTestApp(() => capturedError);
    const response = await request(app).get('/test');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(response.body.error.details)).toBe(true);
    expect(response.body.error.details[0].path).toBe('title');
  });

  it('formats Mongoose CastError as 400 INVALID_ID', async () => {
    const app = buildTestApp(
      () => new mongoose.Error.CastError('ObjectId', 'bad-id', '_id')
    );

    const response = await request(app).get('/test');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'INVALID_ID',
        message: 'Invalid identifier provided for field "_id".',
        details: null
      }
    });
  });

  it('formats MongoDB duplicate key errors as 409 DUPLICATE_RESOURCE', async () => {
    const app = buildTestApp(() => ({
      code: 11000,
      keyValue: { email: 'user@example.com' }
    }));

    const response = await request(app).get('/test');

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        code: 'DUPLICATE_RESOURCE',
        message: 'A resource with the provided unique value already exists.',
        details: { email: 'user@example.com' }
      }
    });
  });

  it('formats JWT errors as 401', async () => {
    const app = buildTestApp(() => new jwt.JsonWebTokenError('jwt malformed'));
    const response = await request(app).get('/test');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  it('formats unexpected errors as 500 INTERNAL_SERVER_ERROR without leaking internals', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = buildTestApp(() => new Error('Sensitive database detail'));

    const response = await request(app).get('/test');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected internal server error occurred.',
        details: null
      }
    });
    expect(consoleSpy).toHaveBeenCalledTimes(1);
  });
});
