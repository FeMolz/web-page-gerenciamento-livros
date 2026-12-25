import {
  attachCoverFallback,
  createCoverFallbackHtml,
  escapeHtml,
  formatAuthors,
  getStatusMeta
} from '../utils/dom.js';
import { icon } from '../utils/icons.js';

export function createBookCard(book, { readOnly = false, onOpenDetails, onToggleFavorite }) {
  const card = document.createElement('article');
  card.className =
    'book-card group relative flex flex-col rounded-2xl bg-surface border border-border-subtle overflow-hidden cursor-pointer focus-within:ring-2 focus-within:ring-accent';

  const statusMeta = getStatusMeta(book.status);
  const authorsText = formatAuthors(book.authors);
  const hasRating = book.rating !== null && book.rating !== undefined && book.rating !== '';

  const coverMarkup = book.coverUrl
    ? `<img data-cover-img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)}" loading="lazy" decoding="async" class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]">`
    : createCoverFallbackHtml(book.title);

  card.innerHTML = `
    <div class="relative aspect-[2/3] w-full overflow-hidden bg-surface-hover">
      ${coverMarkup}
      ${
        hasRating
          ? `<div class="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/75 text-amber-400 text-xs font-semibold">
              ${icon('starFilled', 'w-3 h-3')}
              <span>${escapeHtml(book.rating)}</span>
            </div>`
          : ''
      }
      ${
        !readOnly
          ? `<button type="button" data-fav-btn aria-label="${book.isFavorite ? 'Remove from favorites' : 'Add to favorites'}" aria-pressed="${Boolean(book.isFavorite)}"
              class="absolute top-2.5 left-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                book.isFavorite
                  ? 'bg-danger/90 text-white shadow-sm'
                  : 'bg-black/60 text-white/85 hover:bg-black/80 hover:text-white'
              }">
              ${icon(book.isFavorite ? 'heartFilled' : 'heart', 'w-4 h-4')}
            </button>`
          : ''
      }
    </div>
    <div class="flex flex-col flex-1 p-3.5 gap-1.5">
      <h4 class="font-semibold text-sm text-ink leading-snug line-clamp-2" title="${escapeHtml(book.title)}">
        ${escapeHtml(book.title)}
      </h4>
      <p class="text-xs text-ink-muted truncate" title="${escapeHtml(authorsText)}">
        ${escapeHtml(authorsText)}
      </p>
      <div class="mt-auto pt-2 flex items-center justify-between gap-2">
        <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${statusMeta.pillClass}">
          ${escapeHtml(statusMeta.label)}
        </span>
        ${
          book.pages
            ? `<span class="text-[11px] text-ink-muted">${escapeHtml(book.pages)}p</span>`
            : ''
        }
      </div>
    </div>
  `;

  attachCoverFallback(card, book.title);

  card.addEventListener('click', () => {
    if (typeof onOpenDetails === 'function') {
      onOpenDetails(book);
    }
  });

  if (!readOnly && typeof onToggleFavorite === 'function') {
    const favButton = card.querySelector('[data-fav-btn]');
    if (favButton) {
      favButton.addEventListener('click', (event) => {
        event.stopPropagation();
        onToggleFavorite(book, favButton);
      });
    }
  }

  return card;
}
