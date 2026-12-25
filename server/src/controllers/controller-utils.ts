import type { Request } from 'express';
import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';

export function getAuthenticatedUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) {
    throw new AppError(
      401,
      ERROR_CODES.UNAUTHORIZED,
      'User authentication is required.'
    );
  }
  return userId;
}

export function getRequiredParam(req: Request, paramName: string): string {
  const value = req.params[paramName];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      `Missing required route parameter "${paramName}".`
    );
  }
  return value;
}
