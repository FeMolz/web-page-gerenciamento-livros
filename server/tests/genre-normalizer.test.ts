import { describe, expect, it } from 'vitest';
import {
  applyGenreMerge,
  applyGenreRemoval,
  cleanGenreLabel,
  normalizeGenreKey,
  sanitizeGenres
} from '../src/utils/genre-normalizer.js';

describe('genre-normalizer', () => {
  it('cleans whitespace and normalizes accents/case into a stable key', () => {
    expect(cleanGenreLabel('  Ficção   Científica  ')).toBe('Ficção Científica');
    expect(normalizeGenreKey('  Ficção   Científica ')).toBe('ficcao cientifica');
    expect(normalizeGenreKey('SCI-FI')).toBe('sci-fi');
  });

  it('deduplicates genres case- and accent-insensitively while preserving first casing', () => {
    const result = sanitizeGenres([
      '  Sci-Fi ',
      'sci-fi',
      'Ficção',
      'ficcao',
      '   ',
      'Fantasy'
    ]);

    expect(result).toEqual(['Sci-Fi', 'Ficção', 'Fantasy']);
  });

  it('merges source genres into target genre and removes resulting duplicates', () => {
    const result = applyGenreMerge(
      ['sci-fi', 'Classic', 'Ficção Científica'],
      ['sci-fi', 'ficcao cientifica'],
      'Sci-Fi'
    );

    expect(result.changed).toBe(true);
    expect(result.genres).toEqual(['Sci-Fi', 'Classic']);
  });

  it('reports changed=false when a book contains none of the source genres', () => {
    const result = applyGenreMerge(
      ['Fantasy', 'Adventure'],
      ['sci-fi'],
      'Sci-Fi'
    );

    expect(result.changed).toBe(false);
    expect(result.genres).toEqual(['Fantasy', 'Adventure']);
  });

  it('removes matching genre case- and accent-insensitively', () => {
    const result = applyGenreRemoval(['Ficção', 'History'], 'ficcao');

    expect(result.changed).toBe(true);
    expect(result.genres).toEqual(['History']);
  });
});
