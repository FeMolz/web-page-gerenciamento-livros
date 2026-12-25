import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../errors/app-error.js';
import { ERROR_CODES, type ErrorCode } from '../errors/error-codes.js';

interface ErrorResponseBody {
  error: {
    code: ErrorCode;
    message: string;
    details: unknown;
  };
}

interface MongoDuplicateKeyError {
  code: number;
  keyValue?: Record<string, unknown>;
}

function isMongoDuplicateKeyError(error: unknown): error is MongoDuplicateKeyError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: unknown }).code === 11000
  );
}

function isMalformedJsonError(error: unknown): boolean {
  return (
    error instanceof SyntaxError &&
    'status' in error &&
    (error as { status: unknown }).status === 400 &&
    'body' in error
  );
}

function sendErrorResponse(
  res: Response,
  statusCode: number,
  code: ErrorCode,
  message: string,
  details: unknown = null
): void {
  const payload: ErrorResponseBody = {
    error: {
      code,
      message,
      details
    }
  };

  res.status(statusCode).json(payload);
}

export function errorHandlerMiddleware(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (error instanceof AppError) {
    sendErrorResponse(
      res,
      error.statusCode,
      error.code,
      error.message,
      error.details ?? null
    );
    return;
  }

  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message
    }));
    sendErrorResponse(
      res,
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Request validation failed.',
      details
    );
    return;
  }

  if (isMalformedJsonError(error)) {
    sendErrorResponse(
      res,
      400,
      ERROR_CODES.INVALID_JSON,
      'Malformed JSON request body.',
      null
    );
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    sendErrorResponse(
      res,
      400,
      ERROR_CODES.INVALID_ID,
      `Invalid identifier provided for field "${error.path}".`,
      null
    );
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map((err) => ({
      path: err.path,
      message: err.message
    }));
    sendErrorResponse(
      res,
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Database validation failed.',
      details
    );
    return;
  }

  if (isMongoDuplicateKeyError(error)) {
    sendErrorResponse(
      res,
      409,
      ERROR_CODES.DUPLICATE_RESOURCE,
      'A resource with the provided unique value already exists.',
      error.keyValue ?? null
    );
    return;
  }

  if (error instanceof jwt.TokenExpiredError) {
    sendErrorResponse(
      res,
      401,
      ERROR_CODES.TOKEN_EXPIRED,
      'Authentication token has expired.',
      null
    );
    return;
  }

  if (error instanceof jwt.JsonWebTokenError) {
    sendErrorResponse(
      res,
      401,
      ERROR_CODES.INVALID_TOKEN,
      'Authentication token is invalid.',
      null
    );
    return;
  }

  console.error('Unhandled error:', error);

  sendErrorResponse(
    res,
    500,
    ERROR_CODES.INTERNAL_SERVER_ERROR,
    'An unexpected internal server error occurred.',
    null
  );
}
