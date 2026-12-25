import cors from 'cors';
import express, { type Express } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { AppError } from './errors/app-error.js';
import { ERROR_CODES } from './errors/error-codes.js';
import { errorHandlerMiddleware } from './middlewares/error-handler.middleware.js';
import apiRoutes from './routes/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveClientDirectory(): string {
  const distRelativeClient = path.resolve(__dirname, '../client');
  if (fs.existsSync(distRelativeClient)) {
    return distRelativeClient;
  }

  const srcRelativeClient = path.resolve(__dirname, '../../client');
  if (fs.existsSync(srcRelativeClient)) {
    return srcRelativeClient;
  }

  return path.resolve(process.cwd(), 'client');
}

export function createApp(): Express {
  const app = express();
  const corsOrigin =
    env.CORS_ORIGIN === '*'
      ? true
      : env.CORS_ORIGIN.split(',').map((origin) => origin.trim());

  app.use(express.json());
  app.use(cors({ origin: corsOrigin }));

  app.use('/api', apiRoutes);

  app.use('/api', (_req, _res, next) => {
    next(
      new AppError(
        404,
        ERROR_CODES.ROUTE_NOT_FOUND,
        'The requested API endpoint does not exist.'
      )
    );
  });

  const clientDir = resolveClientDirectory();
  app.use(express.static(clientDir));

  app.get(/(.*)/, (_req, res) => {
    res.sendFile(path.join(clientDir, 'index.html'));
  });

  app.use(errorHandlerMiddleware);

  return app;
}
