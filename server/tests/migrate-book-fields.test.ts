import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { buildBookMigrationUpdate } from '../src/scripts/migrate-book-fields.js';

describe('buildBookMigrationUpdate', () => {
  it('migrates Portuguese keys and status enum while preserving original content values', () => {
    const userId = new Types.ObjectId();
    const legacyDoc = {
      _id: new Types.ObjectId(),
      titulo: 'Dom Casmurro',
      autor: ['Machado de Assis'],
      editora: 'Companhia das Letras',
      anoPublicacao: 1899,
      genero: ['Romance', 'Clássico Brasileiro'],
      numeroPaginas: 256,
      sinopse: 'Uma sinopse original em português que não deve ser traduzida.',
      capaUrl: 'https://example.com/dom-casmurro.jpg',
      anoLeitura: 2024,
      status: 'Lido',
      nota: 10,
      user: userId,
      isFavorite: true,
      order: 1
    };

    const update = buildBookMigrationUpdate(legacyDoc);

    expect(update).toEqual({
      $set: {
        title: 'Dom Casmurro',
        authors: ['Machado de Assis'],
        publisher: 'Companhia das Letras',
        publicationYear: 1899,
        genres: ['Romance', 'Clássico Brasileiro'],
        pages: 256,
        synopsis: 'Uma sinopse original em português que não deve ser traduzida.',
        coverUrl: 'https://example.com/dom-casmurro.jpg',
        readingYear: 2024,
        rating: 10,
        userId,
        status: 'read'
      },
      $unset: {
        titulo: '',
        autor: '',
        editora: '',
        anoPublicacao: '',
        genero: '',
        numeroPaginas: '',
        sinopse: '',
        capaUrl: '',
        anoLeitura: '',
        nota: '',
        user: ''
      }
    });
  });

  it('is idempotent and returns null for already migrated documents', () => {
    const migratedDoc = {
      _id: new Types.ObjectId(),
      title: 'Dom Casmurro',
      authors: ['Machado de Assis'],
      readingYear: 2024,
      status: 'read',
      userId: new Types.ObjectId()
    };

    expect(buildBookMigrationUpdate(migratedDoc)).toBeNull();
  });

  it('maps all legacy Portuguese status values accurately', () => {
    expect(buildBookMigrationUpdate({ status: 'Quero Ler' })).toEqual({
      $set: { status: 'want_to_read' }
    });
    expect(buildBookMigrationUpdate({ status: 'Lendo' })).toEqual({
      $set: { status: 'reading' }
    });
    expect(buildBookMigrationUpdate({ status: 'Lido' })).toEqual({
      $set: { status: 'read' }
    });
    expect(buildBookMigrationUpdate({ status: 'Abandonado' })).toEqual({
      $set: { status: 'abandoned' }
    });
  });
});
