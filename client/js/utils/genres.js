export const STANDARD_GENRES = [
  'Sci-Fi',
  'Fantasy',
  'Fiction',
  'Non-Fiction',
  'Romance',
  'Mystery',
  'Thriller',
  'Horror',
  'Biography',
  'History',
  'Philosophy',
  'Psychology',
  'Self-Help',
  'Business',
  'Technology',
  'Science',
  'Classic',
  'Poetry',
  'Graphic Novel',
  'Young Adult'
];

const GENRE_ALIAS_GROUPS = {
  'sci-fi': ['sci-fi', 'scifi', 'sci fi', 'science fiction', 'ficcao cientifica', 'fc'],
  fantasy: ['fantasy', 'fantasia', 'high fantasy', 'alta fantasia'],
  fiction: ['fiction', 'ficcao', 'literary fiction', 'ficcao literaria'],
  'non-fiction': ['non-fiction', 'nonfiction', 'non fiction', 'nao-ficcao', 'nao ficcao'],
  romance: ['romance', 'romantico', 'love story'],
  mystery: ['mystery', 'misterio', 'detective', 'policial', 'crime', 'investigacao'],
  thriller: ['thriller', 'suspense', 'psychological thriller', 'suspense psicologico'],
  horror: ['horror', 'terror', 'supernatural', 'sobrenatural'],
  biography: ['biography', 'biografia', 'autobiography', 'autobiografia', 'memoir', 'memorias'],
  history: ['history', 'historia', 'historical', 'historico', 'historical fiction', 'ficcao historica'],
  philosophy: ['philosophy', 'filosofia'],
  psychology: ['psychology', 'psicologia'],
  'self-help': [
    'self-help',
    'self help',
    'selfhelp',
    'autoajuda',
    'auto-ajuda',
    'desenvolvimento pessoal',
    'personal development',
    'productivity',
    'produtividade'
  ],
  business: [
    'business',
    'negocios',
    'entrepreneurship',
    'empreendedorismo',
    'finance',
    'financas',
    'economics',
    'economia'
  ],
  technology: [
    'technology',
    'tecnologia',
    'tech',
    'programming',
    'programacao',
    'software',
    'computer science',
    'computacao'
  ],
  science: ['science', 'ciencia', 'ciencias', 'popular science', 'divulgacao cientifica'],
  classic: ['classic', 'classics', 'classico', 'classicos'],
  poetry: ['poetry', 'poesia', 'poems', 'poemas'],
  'graphic-novel': ['graphic novel', 'comics', 'hq', 'quadrinhos', 'manga', 'mangas'],
  'young-adult': ['young adult', 'ya', 'jovem adulto', 'infantojuvenil', 'juvenil']
};

export function cleanGenreLabel(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeGenreKey(value) {
  return cleanGenreLabel(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function normalizeCompactKey(value) {
  return normalizeGenreKey(value).replace(/[^a-z0-9]/g, '');
}

const ALIAS_LOOKUP = new Map();
for (const [groupId, aliases] of Object.entries(GENRE_ALIAS_GROUPS)) {
  for (const alias of aliases) {
    ALIAS_LOOKUP.set(normalizeCompactKey(alias), groupId);
  }
}

const STANDARD_GENRE_KEYS = new Map(
  STANDARD_GENRES.map((genre) => [normalizeCompactKey(genre), genre])
);

export function getAliasGroupId(value) {
  const compact = normalizeCompactKey(value);
  return ALIAS_LOOKUP.get(compact) || null;
}

export function collectGenreCounts(books) {
  const map = new Map();
  for (const book of books) {
    const genres = Array.isArray(book.genres) ? book.genres : [];
    for (const rawGenre of genres) {
      const cleaned = cleanGenreLabel(rawGenre);
      if (!cleaned) continue;
      map.set(cleaned, (map.get(cleaned) || 0) + 1);
    }
  }

  return Array.from(map.entries())
    .map(([name, count]) => ({
      name,
      count,
      key: normalizeGenreKey(name),
      compactKey: normalizeCompactKey(name),
      aliasGroup: getAliasGroupId(name)
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function levenshteinDistance(a, b) {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const curr = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[b.length];
}

function areGenresSimilar(first, second) {
  if (first.compactKey === second.compactKey) {
    return { similar: true, reason: 'Duplicate spelling / casing' };
  }

  if (first.aliasGroup && second.aliasGroup && first.aliasGroup === second.aliasGroup) {
    return { similar: true, reason: 'Synonyms / language variants' };
  }

  const minLen = Math.min(first.compactKey.length, second.compactKey.length);
  const maxLen = Math.max(first.compactKey.length, second.compactKey.length);
  if (minLen >= 5 && maxLen - minLen <= 2) {
    const distance = levenshteinDistance(first.compactKey, second.compactKey);
    const threshold = minLen >= 8 ? 2 : 1;
    if (distance <= threshold) {
      return { similar: true, reason: 'Possible typo' };
    }
  }

  return { similar: false, reason: '' };
}

export function findSimilarGenreGroups(genreCounts) {
  const n = genreCounts.length;
  if (n < 2) return [];

  const parent = Array.from({ length: n }, (_, i) => i);
  const groupReasons = new Map();

  const find = (i) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };

  const union = (i, j, reason) => {
    const rootI = find(i);
    const rootJ = find(j);
    if (rootI !== rootJ) {
      parent[rootJ] = rootI;
      if (!groupReasons.has(rootI)) {
        groupReasons.set(rootI, reason);
      }
    }
  };

  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const check = areGenresSimilar(genreCounts[i], genreCounts[j]);
      if (check.similar) {
        union(i, j, check.reason);
      }
    }
  }

  const buckets = new Map();
  for (let i = 0; i < n; i += 1) {
    const root = find(i);
    if (!buckets.has(root)) {
      buckets.set(root, []);
    }
    buckets.get(root).push(genreCounts[i]);
  }

  const groups = [];
  for (const [root, items] of buckets.entries()) {
    if (items.length < 2) continue;

    items.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    const standardMatch = items.find((item) => STANDARD_GENRE_KEYS.has(item.compactKey));
    const recommendedTarget = standardMatch
      ? STANDARD_GENRE_KEYS.get(standardMatch.compactKey)
      : items[0].name;

    groups.push({
      items,
      recommendedTarget,
      reason: groupReasons.get(root) || 'Similar genres',
      totalBooks: items.reduce((sum, item) => sum + item.count, 0)
    });
  }

  return groups.sort((a, b) => b.totalBooks - a.totalBooks);
}

export function getGenreSuggestions(query, selectedGenres, userGenreCounts) {
  const selectedKeys = new Set(selectedGenres.map((genre) => normalizeGenreKey(genre)));
  const cleanedQuery = cleanGenreLabel(query);
  const queryKey = normalizeGenreKey(cleanedQuery);
  const queryCompact = normalizeCompactKey(cleanedQuery);
  const queryAliasGroup = getAliasGroupId(cleanedQuery);

  const suggestions = [];
  const emittedKeys = new Set();

  // 1. User's existing genres first (ranked by frequency)
  for (const item of userGenreCounts) {
    if (selectedKeys.has(item.key) || emittedKeys.has(item.key)) continue;

    if (!cleanedQuery) {
      if (suggestions.length < 8) {
        suggestions.push({
          label: item.name,
          source: 'user',
          count: item.count,
          hint: `${item.count} ${item.count === 1 ? 'book' : 'books'}`
        });
        emittedKeys.add(item.key);
      }
      continue;
    }

    const directMatch =
      item.key.includes(queryKey) || item.compactKey.includes(queryCompact);
    const aliasMatch =
      queryAliasGroup !== null && item.aliasGroup === queryAliasGroup;

    if (directMatch || aliasMatch) {
      suggestions.push({
        label: item.name,
        source: 'user',
        count: item.count,
        hint: aliasMatch && !directMatch
          ? `Existing synonym · ${item.count} ${item.count === 1 ? 'book' : 'books'}`
          : `${item.count} ${item.count === 1 ? 'book' : 'books'}`
      });
      emittedKeys.add(item.key);
    }
  }

  // 2. Curated English standard genres not already present
  for (const standardLabel of STANDARD_GENRES) {
    const key = normalizeGenreKey(standardLabel);
    if (selectedKeys.has(key) || emittedKeys.has(key)) continue;

    if (!cleanedQuery) {
      if (suggestions.length < 14) {
        suggestions.push({
          label: standardLabel,
          source: 'standard',
          count: 0,
          hint: 'Suggested'
        });
        emittedKeys.add(key);
      }
      continue;
    }

    const compact = normalizeCompactKey(standardLabel);
    const aliasGroup = getAliasGroupId(standardLabel);
    const directMatch = key.includes(queryKey) || compact.includes(queryCompact);
    const aliasMatch = queryAliasGroup !== null && aliasGroup === queryAliasGroup;

    if (directMatch || aliasMatch) {
      suggestions.push({
        label: standardLabel,
        source: 'standard',
        count: 0,
        hint: aliasMatch && !directMatch ? 'Suggested synonym' : 'Suggested'
      });
      emittedKeys.add(key);
    }
  }

  const exactAlreadyExists =
    !cleanedQuery || selectedKeys.has(queryKey) || emittedKeys.has(queryKey);

  return {
    suggestions: suggestions.slice(0, 10),
    canCreate: Boolean(cleanedQuery) && !exactAlreadyExists,
    createLabel: cleanedQuery
  };
}
