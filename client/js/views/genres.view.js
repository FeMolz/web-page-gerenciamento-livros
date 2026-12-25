import { createBookCard } from '../components/book-card.js';
import { state } from '../state.js';
import { debounce, escapeHtml } from '../utils/dom.js';
import { icon } from '../utils/icons.js';

let viewCallbacks = {};

export function initGenresView(callbacks) {
  viewCallbacks = callbacks;

  const searchIcon = document.getElementById('genreSearchIcon');
  if (searchIcon) searchIcon.innerHTML = icon('search', 'w-4 h-4');

  const searchInput = document.getElementById('genreSearchInput');
  if (searchInput) {
    searchInput.addEventListener(
      'input',
      debounce((event) => {
        state.genreSearchQuery = event.target.value.trim().toLowerCase();
        renderGenreChips();
      }, 120)
    );
  }

  const clearBtn = document.getElementById('clearGenresBtn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      state.selectedGenres.clear();
      renderGenresView();
    });
  }
}

function collectGenreCounts() {
  const counts = new Map();
  state.books.forEach((book) => {
    const genres = Array.isArray(book.genres) ? book.genres : [];
    genres.forEach((genre) => {
      const clean = genre.trim();
      if (!clean) return;
      counts.set(clean, (counts.get(clean) || 0) + 1);
    });
  });
  return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
}

function renderGenreChips() {
  const chipsContainer = document.getElementById('genreChips');
  const clearBtn = document.getElementById('clearGenresBtn');
  if (!chipsContainer) return;

  const allGenres = collectGenreCounts();
  const visibleGenres = state.genreSearchQuery
    ? allGenres.filter(([name]) => name.toLowerCase().includes(state.genreSearchQuery))
    : allGenres;

  if (clearBtn) {
    clearBtn.classList.toggle('hidden', state.selectedGenres.size === 0);
  }

  chipsContainer.innerHTML = '';

  if (allGenres.length === 0) {
    chipsContainer.innerHTML =
      '<p class="text-xs text-ink-muted">No genres found yet. Add genres when editing or registering books.</p>';
    return;
  }

  if (visibleGenres.length === 0) {
    chipsContainer.innerHTML =
      '<p class="text-xs text-ink-muted">No genres match your filter.</p>';
    return;
  }

  visibleGenres.forEach(([genre, count]) => {
    const isSelected = state.selectedGenres.has(genre);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
      isSelected
        ? 'bg-accent text-white border-accent'
        : 'bg-input text-ink-secondary border-border-subtle hover:border-border-strong hover:text-ink'
    }`;
    chip.innerHTML = `
      <span>${escapeHtml(genre)}</span>
      <span class="text-[11px] ${isSelected ? 'text-white/80' : 'text-ink-muted'}">${count}</span>
    `;
    chip.addEventListener('click', () => {
      if (state.selectedGenres.has(genre)) {
        state.selectedGenres.delete(genre);
      } else {
        state.selectedGenres.add(genre);
      }
      renderGenresView();
    });
    chipsContainer.appendChild(chip);
  });
}

export function renderGenresView() {
  renderGenreChips();

  const listContainer = document.getElementById('genresList');
  if (!listContainer) return;

  let filteredBooks = state.books;
  if (state.selectedGenres.size > 0) {
    filteredBooks = state.books.filter((book) => {
      const genres = Array.isArray(book.genres) ? book.genres : [];
      return genres.some((genre) => state.selectedGenres.has(genre));
    });
  }

  listContainer.innerHTML = '';

  if (filteredBooks.length === 0) {
    listContainer.innerHTML = `
      <div class="col-span-full flex flex-col items-center justify-center text-center py-16 px-4 rounded-2xl bg-surface border border-border-subtle text-ink-muted gap-3">
        ${icon('tag', 'w-10 h-10 opacity-35')}
        <p class="text-sm font-medium text-ink-secondary">No books found for the selected genres</p>
      </div>
    `;
    return;
  }

  filteredBooks.forEach((book) => {
    listContainer.appendChild(
      createBookCard(book, {
        onOpenDetails: viewCallbacks.onOpenDetails,
        onToggleFavorite: viewCallbacks.onToggleFavorite
      })
    );
  });
}
