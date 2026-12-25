import { createBookCard } from '../components/book-card.js';
import { state } from '../state.js';
import { icon } from '../utils/icons.js';

export function renderFavoritesView({ onOpenDetails, onToggleFavorite }) {
  const container = document.getElementById('favoritesList');
  if (!container) return;

  const favoriteBooks = state.books.filter((book) => book.isFavorite);
  container.innerHTML = '';

  if (favoriteBooks.length === 0) {
    container.innerHTML = `
      <div class="col-span-full flex flex-col items-center justify-center text-center py-16 px-4 rounded-2xl bg-surface border border-border-subtle text-ink-muted gap-3">
        ${icon('heart', 'w-10 h-10 opacity-35')}
        <p class="text-sm font-medium text-ink-secondary">No favorite books yet</p>
        <p class="text-xs max-w-xs">Tap the heart icon on any book card to build your list of all-time favorites.</p>
      </div>
    `;
    return;
  }

  favoriteBooks.forEach((book) => {
    container.appendChild(
      createBookCard(book, {
        onOpenDetails,
        onToggleFavorite
      })
    );
  });
}
