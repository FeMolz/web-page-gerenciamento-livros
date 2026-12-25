import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';

interface TokenPayload {
  id?: string;
  _id?: string;
}

function isTokenPayload(value: unknown): value is TokenPayload {
  return typeof value === 'object' && value !== null;
}

export function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.header('authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(
      new AppError(
        401,
        ERROR_CODES.UNAUTHORIZED,
        'Authentication token is required.'
      )
    );
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();

  if (!token) {
    next(
      new AppError(
        401,
        ERROR_CODES.UNAUTHORIZED,
        'Authentication token is required.'
      )
    );
    return;
  }

  try {
    const decoded: unknown = jwt.verify(token, env.TOKEN_SECRET);

    if (!isTokenPayload(decoded)) {
      next(
        new AppError(
          401,
          ERROR_CODES.INVALID_TOKEN,
          'Authentication token is invalid.'
        )
      );
      return;
    }

    const userId =
      typeof decoded.id === 'string'
        ? decoded.id
        : typeof decoded._id === 'string'
          ? decoded._id
          : null;

    if (!userId) {
      next(
        new AppError(
          401,
          ERROR_CODES.INVALID_TOKEN,
          'Authentication token payload is invalid.'
        )
      );
      return;
    }

    req.user = { id: userId };
    next();
  } catch (error: unknown) {
    if (error instanceof jwt.TokenExpiredError) {
      next(
        new AppError(
          401,
          ERROR_CODES.TOKEN_EXPIRED,
          'Authentication token has expired.'
        )
      );
      return;
    }

    next(
      new AppError(
        401,
        ERROR_CODES.INVALID_TOKEN,
        'Authentication token is invalid.'
      )
    );
  }
}
