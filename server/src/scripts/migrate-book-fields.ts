import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import type { BookStatus } from '../types/book.types.js';

const FIELD_RENAME_MAP: ReadonlyArray<readonly [string, string]> = [
  ['titulo', 'title'],
  ['autor', 'authors'],
  ['editora', 'publisher'],
  ['anoPublicacao', 'publicationYear'],
  ['genero', 'genres'],
  ['numeroPaginas', 'pages'],
  ['sinopse', 'synopsis'],
  ['capaUrl', 'coverUrl'],
  ['anoLeitura', 'readingYear'],
  ['nota', 'rating'],
  ['user', 'userId']
];

const STATUS_MAP: Readonly<Record<string, BookStatus>> = {
  'Quero Ler': 'want_to_read',
  Lendo: 'reading',
  Lido: 'read',
  Abandonado: 'abandoned'
};

interface MigrationStats {
  scanned: number;
  migrated: number;
  skipped: number;
}

export function buildBookMigrationUpdate(
  doc: Record<string, unknown>
): { $set?: Record<string, unknown>; $unset?: Record<string, '' > } | null {
  const setFields: Record<string, unknown> = {};
  const unsetFields: Record<string, ''> = {};

  for (const [legacyKey, newKey] of FIELD_RENAME_MAP) {
    if (legacyKey in doc) {
      if (!(newKey in doc) || doc[newKey] === undefined) {
        setFields[newKey] = doc[legacyKey];
      }
      unsetFields[legacyKey] = '';
    }
  }

  if (typeof doc.status === 'string' && doc.status in STATUS_MAP) {
    setFields.status = STATUS_MAP[doc.status];
  }

  const hasSet = Object.keys(setFields).length > 0;
  const hasUnset = Object.keys(unsetFields).length > 0;

  if (!hasSet && !hasUnset) {
    return null;
  }

  const update: { $set?: Record<string, unknown>; $unset?: Record<string, ''> } = {};
  if (hasSet) {
    update.$set = setFields;
  }
  if (hasUnset) {
    update.$unset = unsetFields;
  }

  return update;
}

async function migrateBooksCollection(isDryRun: boolean): Promise<MigrationStats> {
  const collection = mongoose.connection.collection('books');
  const cursor = collection.find({});
  const stats: MigrationStats = {
    scanned: 0,
    migrated: 0,
    skipped: 0
  };

  for await (const rawDoc of cursor) {
    stats.scanned += 1;
    const doc = rawDoc as Record<string, unknown>;
    const update = buildBookMigrationUpdate(doc);

    if (!update) {
      stats.skipped += 1;
      continue;
    }

    if (!isDryRun) {
      await collection.updateOne({ _id: rawDoc._id }, update);
    }

    stats.migrated += 1;
  }

  return stats;
}

async function run(): Promise<void> {
  const isDryRun = process.argv.includes('--dry-run');

  try {
    await connectDatabase();
    console.log(
      isDryRun
        ? 'Running book field migration in DRY-RUN mode (no changes will be written)...'
        : 'Running book field migration...'
    );

    const stats = await migrateBooksCollection(isDryRun);
    console.log(
      `Migration finished. Scanned: ${stats.scanned}, Migrated: ${stats.migrated}, Already up to date: ${stats.skipped}.`
    );
  } catch (error: unknown) {
    console.error('Book field migration failed:', error);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  process.argv[1].replace(/\\/g, '/').endsWith('migrate-book-fields.ts');

if (isDirectExecution) {
  void run();
}
