import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';

const app = createApp();

function generateTestToken(userId = '507f1f77bcf86cd799439011'): string {
  return jwt.sign({ id: userId }, env.TOKEN_SECRET, { expiresIn: '1h' });
}

describe('API Routes & Boundary Validation', () => {
  it('rejects unauthenticated requests to protected routes with 401 UNAUTHORIZED', async () => {
    const response = await request(app).get('/api/books');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication token is required.',
        details: null
      }
    });
  });

  it('rejects invalid Bearer tokens with 401 INVALID_TOKEN', async () => {
    const response = await request(app)
      .get('/api/books')
      .set('Authorization', 'Bearer invalid.jwt.token');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });

  it('validates POST /api/books body at boundary and returns 400 VALIDATION_ERROR', async () => {
    const token = generateTestToken();
    const response = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: '',
        authors: [],
        readingYear: 'not-a-year'
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(response.body.error.details)).toBe(true);
    expect(response.body.error.details.length).toBeGreaterThanOrEqual(3);
  });

  it('rejects non-integer publicationYear on POST /api/books with 400 VALIDATION_ERROR', async () => {
    const token = generateTestToken();
    const response = await request(app)
      .post('/api/books')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'The Republic',
        authors: ['Plato'],
        readingYear: 2026,
        publicationYear: -380.5
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('validates ObjectId params on GET /api/books/:id', async () => {
    const token = generateTestToken();
    const response = await request(app)
      .get('/api/books/invalid-id')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('validates query params on GET /api/friends/search', async () => {
    const token = generateTestToken();
    const response = await request(app)
      .get('/api/friends/search')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 ROUTE_NOT_FOUND for unknown /api routes', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'The requested API endpoint does not exist.',
        details: null
      }
    });
  });

  it('returns 400 INVALID_JSON on malformed JSON payload', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });

  it('validates PATCH /api/books/genres/merge payload at boundary', async () => {
    const token = generateTestToken();
    const response = await request(app)
      .patch('/api/books/genres/merge')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sourceGenres: [],
        targetGenre: '   '
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(response.body.error.details)).toBe(true);
    expect(response.body.error.details.length).toBeGreaterThanOrEqual(2);
  });
});
