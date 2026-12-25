export function cleanGenreLabel(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeGenreKey(value: string): string {
  return cleanGenreLabel(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function sanitizeGenres(genres: readonly string[]): string[] {
  const seenKeys = new Set<string>();
  const sanitized: string[] = [];

  for (const rawGenre of genres) {
    const cleaned = cleanGenreLabel(rawGenre);
    if (!cleaned) {
      continue;
    }

    const key = normalizeGenreKey(cleaned);
    if (seenKeys.has(key)) {
      continue;
    }

    seenKeys.add(key);
    sanitized.push(cleaned);
  }

  return sanitized;
}

export function applyGenreMerge(
  existingGenres: readonly string[],
  sourceGenres: readonly string[],
  targetGenre: string
): { genres: string[]; changed: boolean } {
  const cleanedTarget = cleanGenreLabel(targetGenre);
  const sourceKeys = new Set(sourceGenres.map((genre) => normalizeGenreKey(genre)));

  const replaced = existingGenres.map((genre) => {
    const key = normalizeGenreKey(genre);
    return sourceKeys.has(key) ? cleanedTarget : genre;
  });

  const merged = sanitizeGenres(replaced);
  const changed =
    merged.length !== existingGenres.length ||
    merged.some((genre, index) => genre !== existingGenres[index]);

  return { genres: merged, changed };
}

export function applyGenreRemoval(
  existingGenres: readonly string[],
  genreToRemove: string
): { genres: string[]; changed: boolean } {
  const targetKey = normalizeGenreKey(genreToRemove);
  const remaining = sanitizeGenres(
    existingGenres.filter((genre) => normalizeGenreKey(genre) !== targetKey)
  );

  const changed =
    remaining.length !== existingGenres.length ||
    remaining.some((genre, index) => genre !== existingGenres[index]);

  return { genres: remaining, changed };
}
