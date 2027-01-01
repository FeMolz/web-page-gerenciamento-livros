import { BOOKS_API_URL, apiRequest } from '../api.js';
import { createBookCard } from '../components/book-card.js';
import { createGenrePicker } from '../components/genre-picker.js';
import { state } from '../state.js';
import { closeModal, confirmDialog, openModal } from '../ui/modal.js';
import { renderBookGridSkeleton } from '../ui/skeleton.js';
import { showToast } from '../ui/toast.js';
import {
  attachCoverFallback,
  createCoverFallbackHtml,
  debounce,
  escapeHtml,
  formatAuthors,
  formatPublicationYear,
  getStatusMeta,
  renderStars,
  setButtonLoading
} from '../utils/dom.js';
import { icon } from '../utils/icons.js';

let callbacks = {};
let genrePicker = null;

export function initLibraryView(options) {
  callbacks = options;

  const genrePickerContainer = document.getElementById('genrePickerContainer');
  if (genrePickerContainer) {
    genrePicker = createGenrePicker(genrePickerContainer, {
      getBooks: () => state.books
    });
  }

  const searchIcon = document.getElementById('librarySearchIcon');
  if (searchIcon) searchIcon.innerHTML = icon('search', 'w-4 h-4');

  const searchInput = document.getElementById('librarySearchInput');
  if (searchInput) {
    searchInput.addEventListener(
      'input',
      debounce((event) => {
        state.searchQuery = event.target.value.trim().toLowerCase();
        renderLibraryYears();
      }, 140)
    );
  }

  document.querySelectorAll('[data-status-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.statusFilter = btn.getAttribute('data-status-filter');
      updateStatusFilterPills();
      renderLibraryYears();
    });
  });

  document.getElementById('openAddYearBtn')?.addEventListener('click', openAddYearModal);
  document.getElementById('openQuickAddBookBtn')?.addEventListener('click', () => {
    openRegisterModal(new Date().getFullYear());
  });
  document.getElementById('mobileQuickAddBtn')?.addEventListener('click', () => {
    openRegisterModal(new Date().getFullYear());
  });

  document.getElementById('registerForm')?.addEventListener('submit', handleBookFormSubmit);
  document.getElementById('addYearForm')?.addEventListener('submit', handleAddYearSubmit);
  document.getElementById('editYearForm')?.addEventListener('submit', handleEditYearSubmit);

  // Live preview updates inside Add/Edit modal
  const coverUrlInput = document.getElementById('coverUrl');
  const titleInput = document.getElementById('title');
  const ratingInput = document.getElementById('rating');
  const bookYearInput = document.getElementById('bookYear');

  const refreshCoverPreview = debounce(() => {
    updateCoverPreview(coverUrlInput?.value.trim() || '', titleInput?.value.trim() || '');
  }, 180);

  coverUrlInput?.addEventListener('input', refreshCoverPreview);
  titleInput?.addEventListener('input', refreshCoverPreview);
  ratingInput?.addEventListener('input', () => {
    updateRatingPreview(ratingInput.value);
  });
  bookYearInput?.addEventListener('input', () => {
    const label = document.getElementById('modalYear');
    if (label) label.textContent = bookYearInput.value || '';
  });

  updateStatusFilterPills();
}

export async function fetchAndRenderBooks() {
  const container = document.getElementById('yearsContainer');
  state.isLoadingBooks = true;
  if (container && state.books.length === 0) {
    container.innerHTML = renderBookGridSkeleton(8);
  }

  try {
    state.books = await apiRequest(BOOKS_API_URL);
    renderLibraryView();
    callbacks.onBooksChanged?.();
  } catch (error) {
    console.error('Error fetching books:', error);
    showToast(`Could not load books: ${error.message}`, 'error');
    if (container && state.books.length === 0) {
      container.innerHTML = `
        <div class="rounded-2xl bg-surface border border-border-subtle p-10 text-center text-ink-muted text-sm">
          Failed to load your library. Please refresh the page.
        </div>
      `;
    }
  } finally {
    state.isLoadingBooks = false;
  }
}

export function renderLibraryView() {
  renderLibraryStats();
  updateStatusFilterPills();
  renderLibraryYears();
}

function renderLibraryStats() {
  const container = document.getElementById('libraryStats');
  if (!container) return;

  const totalBooks = state.books.length;
  const currentYear = new Date().getFullYear();
  const readThisYear = state.books.filter(
    (book) => Number(book.readingYear) === currentYear && book.status === 'read'
  ).length;
  const currentlyReading = state.books.filter((book) => book.status === 'reading').length;

  const ratedBooks = state.books.filter(
    (book) => typeof book.rating === 'number' && !Number.isNaN(book.rating)
  );
  const averageRating =
    ratedBooks.length > 0
      ? (
          ratedBooks.reduce((sum, book) => sum + Number(book.rating), 0) /
          ratedBooks.length
        ).toFixed(1)
      : '—';

  const stats = [
    { label: 'Total Books', value: totalBooks, iconName: 'bookOpen', tone: 'text-accent' },
    { label: `Read in ${currentYear}`, value: readThisYear, iconName: 'checkCircle', tone: 'text-success' },
    { label: 'Reading Now', value: currentlyReading, iconName: 'bookMarked', tone: 'text-warning' },
    { label: 'Avg. Rating', value: averageRating === '—' ? '—' : `${averageRating}/10`, iconName: 'starFilled', tone: 'text-amber-400' }
  ];

  container.innerHTML = stats
    .map(
      (stat) => `
      <div class="flex items-center justify-between px-4 py-3.5 rounded-2xl bg-surface border border-border-subtle">
        <div>
          <p class="text-xs text-ink-muted">${escapeHtml(stat.label)}</p>
          <p class="text-xl font-semibold text-ink mt-0.5">${escapeHtml(stat.value)}</p>
        </div>
        <div class="w-9 h-9 rounded-xl bg-surface-hover flex items-center justify-center ${stat.tone}">
          ${icon(stat.iconName, 'w-4 h-4')}
        </div>
      </div>
    `
    )
    .join('');
}

function updateStatusFilterPills() {
  document.querySelectorAll('[data-status-filter]').forEach((btn) => {
    const isActive = btn.getAttribute('data-status-filter') === state.statusFilter;
    btn.classList.toggle('bg-accent', isActive);
    btn.classList.toggle('text-white', isActive);
    btn.classList.toggle('bg-input', !isActive);
    btn.classList.toggle('text-ink-secondary', !isActive);
    btn.classList.toggle('hover:text-ink', !isActive);
    btn.classList.toggle('hover:bg-surface-hover', !isActive);
  });
}

function getFilteredBooks() {
  return state.books.filter((book) => {
    if (state.statusFilter !== 'all' && book.status !== state.statusFilter) {
      return false;
    }

    if (state.searchQuery) {
      const titleMatch = (book.title || '').toLowerCase().includes(state.searchQuery);
      const authorMatch = formatAuthors(book.authors)
        .toLowerCase()
        .includes(state.searchQuery);
      return titleMatch || authorMatch;
    }

    return true;
  });
}

export function renderLibraryYears() {
  const container = document.getElementById('yearsContainer');
  if (!container) return;

  const isFiltering = Boolean(state.searchQuery) || state.statusFilter !== 'all';
  const filteredBooks = getFilteredBooks();

  const booksByYear = filteredBooks.reduce((acc, book) => {
    const year = String(book.readingYear || 'Unknown');
    if (!acc[year]) acc[year] = [];
    acc[year].push(book);
    return acc;
  }, {});

  Object.keys(booksByYear).forEach((year) => {
    booksByYear[year].sort((a, b) => (a.order || 0) - (b.order || 0));
  });

  if (!isFiltering) {
    state.customAddedYears.forEach((year) => {
      if (!booksByYear[year]) booksByYear[year] = [];
    });

    const currentYear = String(new Date().getFullYear());
    if (!booksByYear[currentYear]) {
      booksByYear[currentYear] = [];
    }
  }

  const sortedYears = Object.keys(booksByYear).sort((a, b) => Number(b) - Number(a));
  container.innerHTML = '';

  if (sortedYears.length === 0) {
    container.innerHTML = `
      <div class="flex flex-col items-center justify-center text-center py-16 px-4 rounded-2xl bg-surface border border-border-subtle text-ink-muted gap-3">
        ${icon('search', 'w-9 h-9 opacity-40')}
        <p class="text-sm font-medium text-ink-secondary">No books match your current filters</p>
        <button type="button" id="resetFiltersBtn" class="px-3.5 py-1.5 rounded-lg bg-surface-hover text-xs font-medium text-ink hover:bg-border-subtle transition-colors">
          Reset filters
        </button>
      </div>
    `;
    document.getElementById('resetFiltersBtn')?.addEventListener('click', () => {
      state.searchQuery = '';
      state.statusFilter = 'all';
      const searchInput = document.getElementById('librarySearchInput');
      if (searchInput) searchInput.value = '';
      renderLibraryView();
    });
    return;
  }

  sortedYears.forEach((year) => {
    const yearBooks = booksByYear[year];
    const isCollapsed = !isFiltering && state.collapsedYears.has(year);

    const section = document.createElement('section');
    section.className = 'rounded-2xl bg-surface border border-border-subtle p-4 sm:p-6';
    section.dataset.year = year;

    const header = document.createElement('div');
    header.className = `flex flex-wrap items-center justify-between gap-3 ${
      isCollapsed ? '' : 'pb-4 mb-5 border-b border-border-subtle'
    }`;

    header.innerHTML = `
      <button type="button" data-toggle-year class="flex items-center gap-2.5 text-left group">
        <span class="text-ink-muted group-hover:text-ink transition-transform duration-200 ${
          isCollapsed ? '-rotate-90' : ''
        }">
          ${icon('chevronDown', 'w-5 h-5')}
        </span>
        <h3 class="font-serif text-2xl font-semibold text-ink">${escapeHtml(year)}</h3>
        <span class="px-2.5 py-0.5 rounded-full text-xs font-medium bg-surface-hover text-ink-muted">
          ${yearBooks.length} ${yearBooks.length === 1 ? 'book' : 'books'}
        </span>
      </button>

      <div class="flex items-center gap-1.5">
        <button type="button" data-add-book-year
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-soft text-accent hover:bg-accent hover:text-white text-xs font-semibold transition-colors">
          ${icon('plus', 'w-3.5 h-3.5')}
          <span>Add</span>
        </button>
        <button type="button" data-edit-year aria-label="Rename year ${escapeHtml(year)}" title="Rename year"
          class="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors">
          ${icon('pencil', 'w-4 h-4')}
        </button>
        <button type="button" data-delete-year aria-label="Delete year ${escapeHtml(year)}" title="Delete year"
          class="p-2 rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors">
          ${icon('trash', 'w-4 h-4')}
        </button>
      </div>
    `;

    header.querySelector('[data-toggle-year]').addEventListener('click', () => {
      if (state.collapsedYears.has(year)) {
        state.collapsedYears.delete(year);
      } else {
        state.collapsedYears.add(year);
      }
      renderLibraryYears();
    });

    header.querySelector('[data-add-book-year]').addEventListener('click', () => {
      openRegisterModal(year);
    });

    header.querySelector('[data-edit-year]').addEventListener('click', () => {
      openEditYearModal(year);
    });

    header.querySelector('[data-delete-year]').addEventListener('click', () => {
      void handleDeleteYear(year);
    });

    section.appendChild(header);

    if (!isCollapsed) {
      const grid = document.createElement('div');
      grid.className =
        'grid grid-cols-2 @[520px]:grid-cols-3 @[760px]:grid-cols-4 @[1020px]:grid-cols-5 @[1280px]:grid-cols-6 gap-3 sm:gap-4 lg:gap-5';

      if (yearBooks.length === 0) {
        grid.innerHTML = `
          <div class="col-span-full py-8 text-center text-sm text-ink-muted">
            No books registered for ${escapeHtml(year)} yet.
          </div>
        `;
      } else {
        yearBooks.forEach((book) => {
          grid.appendChild(
            createBookCard(book, {
              onOpenDetails: openDetailsModal,
              onToggleFavorite: handleToggleFavorite
            })
          );
        });
      }

      section.appendChild(grid);
    }

    container.appendChild(section);
  });
}

export async function handleToggleFavorite(book, buttonElement) {
  const nextStatus = !book.isFavorite;
  book.isFavorite = nextStatus;

  if (buttonElement) {
    buttonElement.setAttribute('aria-pressed', String(nextStatus));
    buttonElement.setAttribute(
      'aria-label',
      nextStatus ? 'Remove from favorites' : 'Add to favorites'
    );
    buttonElement.className = `absolute top-2 left-2 w-9 h-9 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all ${
      nextStatus
        ? 'bg-danger/90 text-white shadow-sm'
        : 'bg-black/60 text-white/85 hover:bg-black/80 hover:text-white'
    }`;
    buttonElement.innerHTML = icon(nextStatus ? 'heartFilled' : 'heart', 'w-4 h-4');
  }

  callbacks.onBooksChanged?.();

  try {
    await apiRequest(`${BOOKS_API_URL}/${book._id}`, {
      method: 'PATCH',
      body: { isFavorite: nextStatus }
    });
  } catch (error) {
    book.isFavorite = !nextStatus;
    renderLibraryYears();
    callbacks.onBooksChanged?.();
    showToast(`Failed to update favorite: ${error.message}`, 'error');
  }
}

function updateCoverPreview(coverUrl, title) {
  const previewBox = document.getElementById('coverPreviewBox');
  if (!previewBox) return;

  if (coverUrl) {
    previewBox.innerHTML = `<img data-cover-img src="${escapeHtml(coverUrl)}" alt="Cover preview" class="w-full h-full object-cover">`;
    attachCoverFallback(previewBox, title || 'Cover Preview', true);
  } else {
    previewBox.innerHTML = createCoverFallbackHtml(title || 'Cover Preview', true);
  }
}

function updateRatingPreview(ratingValue) {
  const preview = document.getElementById('ratingPreviewStars');
  if (!preview) return;
  preview.innerHTML = renderStars(ratingValue);
}

export function openRegisterModal(year) {
  const form = document.getElementById('registerForm');
  form.reset();
  document.getElementById('modalAction').textContent = 'Add';
  document.getElementById('modalYear').textContent = String(year);
  document.getElementById('bookYear').value = String(year);
  document.getElementById('bookId').value = '';
  document.getElementById('status').value = 'read';
  genrePicker?.clear();
  updateCoverPreview('', '');
  updateRatingPreview('');
  openModal('registerModal');
  document.getElementById('title')?.focus();
}

export function openEditModal(book) {
  closeModal('detailsModal');

  const year = book.readingYear || new Date().getFullYear();
  document.getElementById('modalAction').textContent = 'Edit';
  document.getElementById('modalYear').textContent = String(year);
  document.getElementById('bookYear').value = String(year);
  document.getElementById('bookId').value = book._id;

  document.getElementById('title').value = book.title || '';
  document.getElementById('authors').value = Array.isArray(book.authors)
    ? book.authors.join(', ')
    : book.authors || '';
  document.getElementById('publisher').value = book.publisher || '';
  document.getElementById('publicationYear').value = book.publicationYear ?? '';
  genrePicker?.setValue(book.genres || []);
  document.getElementById('pages').value = book.pages ?? '';
  document.getElementById('rating').value = book.rating ?? '';
  document.getElementById('coverUrl').value = book.coverUrl || '';
  document.getElementById('synopsis').value = book.synopsis || '';
  document.getElementById('status').value = book.status || 'want_to_read';

  updateCoverPreview(book.coverUrl || '', book.title || '');
  updateRatingPreview(book.rating ?? '');
  openModal('registerModal');
}

export function openPrefilledBookModal(templateBook) {
  closeModal('detailsModal');
  const form = document.getElementById('registerForm');
  form.reset();

  const currentYear = new Date().getFullYear();
  document.getElementById('modalAction').textContent = 'Add';
  document.getElementById('modalYear').textContent = String(currentYear);
  document.getElementById('bookYear').value = String(currentYear);
  document.getElementById('bookId').value = '';

  document.getElementById('title').value = templateBook.title || '';
  document.getElementById('authors').value = Array.isArray(templateBook.authors)
    ? templateBook.authors.join(', ')
    : templateBook.authors || '';
  document.getElementById('publisher').value = templateBook.publisher || '';
  document.getElementById('publicationYear').value = templateBook.publicationYear ?? '';
  genrePicker?.setValue(templateBook.genres || []);
  document.getElementById('pages').value = templateBook.pages ?? '';
  document.getElementById('rating').value = '';
  document.getElementById('coverUrl').value = templateBook.coverUrl || '';
  document.getElementById('synopsis').value = templateBook.synopsis || '';
  document.getElementById('status').value = 'want_to_read';

  updateCoverPreview(templateBook.coverUrl || '', templateBook.title || '');
  updateRatingPreview('');
  openModal('registerModal');
}

export function openDetailsModal(
  book,
  { readOnly = false, matchingOwnBook = null, onSaveToLibrary = null } = {}
) {
  const container = document.getElementById('bookDetails');
  if (!container) return;

  const statusMeta = getStatusMeta(book.status);
  const authorsText = formatAuthors(book.authors);
  const formattedPublicationYear = formatPublicationYear(book.publicationYear);
  const genres = Array.isArray(book.genres) ? book.genres.filter(Boolean) : [];
  const hasRating = book.rating !== null && book.rating !== undefined && book.rating !== '';

  const coverMarkup = book.coverUrl
    ? `<img data-cover-img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)}" class="w-full h-full object-cover">`
    : createCoverFallbackHtml(book.title, true);

  let readOnlyActionBar = '';
  if (readOnly) {
    if (matchingOwnBook) {
      const ownStatusMeta = getStatusMeta(matchingOwnBook.status);
      const ownRatingText =
        matchingOwnBook.rating !== null &&
        matchingOwnBook.rating !== undefined &&
        matchingOwnBook.rating !== ''
          ? ` · Your rating: ${escapeHtml(matchingOwnBook.rating)}/10`
          : '';

      readOnlyActionBar = `
        <div class="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-xl bg-accent-soft border border-accent/25 mt-2">
          <div class="flex items-center gap-2 text-xs text-ink">
            <span class="text-accent shrink-0">${icon('sparkles', 'w-4 h-4')}</span>
            <span><strong>In your library</strong> (${escapeHtml(ownStatusMeta.label)}${ownRatingText})</span>
          </div>
        </div>
      `;
    } else if (typeof onSaveToLibrary === 'function') {
      readOnlyActionBar = `
        <div class="flex flex-wrap items-center gap-2.5 pt-4 border-t border-border-subtle">
          <button type="button" id="detailSaveToLibraryBtn"
            class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors shadow-sm">
            ${icon('bookmarkPlus', 'w-4 h-4')}
            <span>Save to Want to Read</span>
          </button>
        </div>
      `;
    }
  }

  container.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-start">
      <div class="md:col-span-4">
        <div class="aspect-[2/3] w-40 sm:w-48 md:w-full mx-auto rounded-2xl overflow-hidden border border-border-subtle bg-surface-hover shadow-md">
          ${coverMarkup}
        </div>
      </div>

      <div class="md:col-span-8 space-y-4 sm:pr-6">
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusMeta.pillClass}">
              ${escapeHtml(statusMeta.label)}
            </span>
            ${
              book.readingYear
                ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs bg-surface-hover text-ink-muted">
                    ${icon('calendar', 'w-3 h-3')} ${escapeHtml(book.readingYear)}
                  </span>`
                : ''
            }
          </div>
          <h3 class="font-serif text-2xl sm:text-3xl font-semibold text-ink leading-tight">
            ${escapeHtml(book.title)}
          </h3>
          <p class="text-sm text-ink-secondary">by ${escapeHtml(authorsText)}</p>
        </div>

        <div class="flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-ink-muted">
          ${book.publisher ? `<span class="px-2.5 py-1 rounded-lg bg-surface border border-border-subtle"><strong class="text-ink-secondary">Publisher:</strong> ${escapeHtml(book.publisher)}</span>` : ''}
          ${formattedPublicationYear ? `<span class="px-2.5 py-1 rounded-lg bg-surface border border-border-subtle"><strong class="text-ink-secondary">Published:</strong> ${escapeHtml(formattedPublicationYear)}</span>` : ''}
          ${book.pages ? `<span class="px-2.5 py-1 rounded-lg bg-surface border border-border-subtle"><strong class="text-ink-secondary">Pages:</strong> ${escapeHtml(book.pages)}</span>` : ''}
        </div>

        ${
          hasRating
            ? `<div class="flex items-center gap-2">
                <span class="inline-flex items-center gap-0.5">${renderStars(book.rating)}</span>
                <span class="text-sm font-semibold text-ink">${escapeHtml(book.rating)}/10</span>
              </div>`
            : ''
        }

        ${
          genres.length > 0
            ? `<div class="flex flex-wrap gap-1.5">
                ${genres
                  .map(
                    (genre) =>
                      `<button type="button" data-detail-genre="${escapeHtml(genre)}" ${readOnly ? 'disabled' : ''}
                        class="px-2.5 py-1 rounded-full text-xs font-medium bg-surface ${
                          readOnly ? 'cursor-default' : 'hover:bg-accent-soft hover:text-accent'
                        } border border-border-subtle text-ink-secondary transition-colors">
                        ${escapeHtml(genre)}
                      </button>`
                  )
                  .join('')}
              </div>`
            : ''
        }

        <div class="pt-3 border-t border-border-subtle space-y-1.5">
          <h4 class="text-xs font-semibold uppercase tracking-wider text-ink-muted">Synopsis</h4>
          <p class="text-sm text-ink-secondary leading-relaxed whitespace-pre-line">
            ${escapeHtml(book.synopsis || 'No synopsis available.')}
          </p>
        </div>

        ${
          !readOnly
            ? `<div class="flex flex-wrap items-center gap-2.5 pt-4 border-t border-border-subtle">
                <button type="button" id="detailFavoriteBtn"
                  class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors ${
                    book.isFavorite
                      ? 'border-danger/40 bg-danger-soft text-danger'
                      : 'border-border-subtle bg-surface text-ink-secondary hover:text-ink hover:bg-surface-hover'
                  }">
                  ${icon(book.isFavorite ? 'heartFilled' : 'heart', 'w-4 h-4')}
                  <span>${book.isFavorite ? 'Favorited' : 'Favorite'}</span>
                </button>
                <button type="button" id="detailEditBtn"
                  class="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors">
                  ${icon('pencil', 'w-3.5 h-3.5')}
                  <span>Edit</span>
                </button>
                <button type="button" id="detailDeleteBtn"
                  class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-danger/30 bg-danger-soft text-danger hover:bg-danger hover:text-white text-xs font-semibold transition-colors ml-auto">
                  ${icon('trash', 'w-3.5 h-3.5')}
                  <span>Delete</span>
                </button>
              </div>`
            : readOnlyActionBar
        }
      </div>
    </div>
  `;

  attachCoverFallback(container, book.title, true);

  if (!readOnly) {
    container.querySelectorAll('[data-detail-genre]').forEach((tagBtn) => {
      tagBtn.addEventListener('click', () => {
        const genre = tagBtn.getAttribute('data-detail-genre');
        closeModal('detailsModal');
        callbacks.onSelectGenreTag?.(genre);
      });
    });

    container.querySelector('#detailFavoriteBtn')?.addEventListener('click', async () => {
      await handleToggleFavorite(book, null);
      renderLibraryYears();
      openDetailsModal(book, { readOnly: false });
    });

    container.querySelector('#detailEditBtn')?.addEventListener('click', () => {
      openEditModal(book);
    });

    container.querySelector('#detailDeleteBtn')?.addEventListener('click', () => {
      void handleDeleteBook(book);
    });
  } else if (typeof onSaveToLibrary === 'function') {
    container.querySelector('#detailSaveToLibraryBtn')?.addEventListener('click', () => {
      onSaveToLibrary(book);
    });
  }

  openModal('detailsModal');
}

async function handleBookFormSubmit(event) {
  event.preventDefault();
  const submitBtn = document.getElementById('saveBookSubmitBtn');
  const formData = new FormData(event.target);
  const bookId = String(formData.get('bookId') || '').trim();

  const rawAuthors = String(formData.get('authors') || '');

  const payload = {
    title: String(formData.get('title') || '').trim(),
    authors: rawAuthors
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    publisher: String(formData.get('publisher') || '').trim(),
    publicationYear: formData.get('publicationYear'),
    genres: genrePicker ? genrePicker.getValue() : [],
    pages: formData.get('pages'),
    rating: formData.get('rating'),
    coverUrl: String(formData.get('coverUrl') || '').trim(),
    synopsis: String(formData.get('synopsis') || '').trim(),
    status: String(formData.get('status') || 'want_to_read'),
    readingYear: Number(formData.get('readingYear'))
  };

  setButtonLoading(submitBtn, true, bookId ? 'Updating...' : 'Saving...');
  try {
    if (bookId) {
      await apiRequest(`${BOOKS_API_URL}/${bookId}`, {
        method: 'PATCH',
        body: payload
      });
      showToast('Book updated successfully.', 'success');
    } else {
      await apiRequest(BOOKS_API_URL, {
        method: 'POST',
        body: payload
      });
      showToast('Book added to your library.', 'success');
    }

    closeModal('registerModal');
    event.target.reset();
    genrePicker?.clear();
    await fetchAndRenderBooks();
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    setButtonLoading(submitBtn, false);
  }
}

async function handleDeleteBook(book) {
  const confirmed = await confirmDialog({
    title: 'Delete Book',
    message: `Are you sure you want to delete "${book.title}"? This action cannot be undone.`,
    confirmLabel: 'Delete Book',
    destructive: true
  });

  if (!confirmed) return;

  try {
    await apiRequest(`${BOOKS_API_URL}/${book._id}`, {
      method: 'DELETE'
    });
    closeModal('detailsModal');
    showToast(`"${book.title}" deleted.`, 'success');
    await fetchAndRenderBooks();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function openAddYearModal() {
  const form = document.getElementById('addYearForm');
  form.reset();
  openModal('addYearModal');
  document.getElementById('newYearInput')?.focus();
}

function handleAddYearSubmit(event) {
  event.preventDefault();
  const yearValue = document.getElementById('newYearInput').value.trim();

  if (!/^\d{4}$/.test(yearValue)) {
    showToast('Please enter a valid 4-digit year.', 'error');
    return;
  }

  state.customAddedYears.add(yearValue);
  state.collapsedYears.delete(yearValue);
  closeModal('addYearModal');
  renderLibraryYears();
  showToast(`Year ${yearValue} added.`, 'success');
}

function openEditYearModal(year) {
  document.getElementById('editYearForm').reset();
  document.getElementById('originalYear').value = year;
  document.getElementById('editYearInput').value = year;
  openModal('editYearModal');
  document.getElementById('editYearInput')?.focus();
}

async function handleEditYearSubmit(event) {
  event.preventDefault();
  const submitBtn = document.getElementById('editYearSubmitBtn');
  const originalYear = document.getElementById('originalYear').value;
  const newYear = document.getElementById('editYearInput').value.trim();

  if (!/^\d{4}$/.test(newYear)) {
    showToast('Please enter a valid 4-digit year.', 'error');
    return;
  }

  setButtonLoading(submitBtn, true, 'Updating...');
  try {
    const data = await apiRequest(`${BOOKS_API_URL}/years/${originalYear}`, {
      method: 'PATCH',
      body: { newYear: Number(newYear) }
    });

    if (state.customAddedYears.has(originalYear)) {
      state.customAddedYears.delete(originalYear);
      state.customAddedYears.add(newYear);
    }

    closeModal('editYearModal');
    await fetchAndRenderBooks();

    const movedCount = data.result?.modifiedCount ?? 0;
    showToast(
      movedCount > 0
        ? `Moved ${movedCount} book(s) to ${newYear}.`
        : `Year updated to ${newYear}.`,
      'success'
    );
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    setButtonLoading(submitBtn, false);
  }
}

async function handleDeleteYear(year) {
  const confirmed = await confirmDialog({
    title: `Delete Year ${year}`,
    message: `Are you sure you want to delete ${year}? ALL books registered in this year will be permanently deleted.`,
    confirmLabel: 'Delete Year',
    destructive: true
  });

  if (!confirmed) return;

  try {
    await apiRequest(`${BOOKS_API_URL}/years/${year}`, {
      method: 'DELETE'
    });

    state.customAddedYears.delete(String(year));
    showToast(`Year ${year} deleted.`, 'success');
    await fetchAndRenderBooks();
  } catch (error) {
    showToast(error.message, 'error');
  }
}
