import { icon } from './icons.js';

export const BOOK_STATUS_META = {
  want_to_read: {
    label: 'Want to Read',
    pillClass: 'status-pill-want-to-read'
  },
  reading: {
    label: 'Reading',
    pillClass: 'status-pill-reading'
  },
  read: {
    label: 'Read',
    pillClass: 'status-pill-read'
  },
  abandoned: {
    label: 'Abandoned',
    pillClass: 'status-pill-abandoned'
  }
};

export function escapeHtml(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getStatusMeta(status) {
  return (
    BOOK_STATUS_META[status] || {
      label: status || 'Unknown',
      pillClass: 'status-pill-want-to-read'
    }
  );
}

export function formatAuthors(authors) {
  if (Array.isArray(authors)) {
    return authors.join(', ');
  }
  return authors || 'Unknown Author';
}

export function formatPublicationYear(year) {
  if (
    year === null ||
    year === undefined ||
    (typeof year === 'string' && year.trim() === '')
  ) {
    return '';
  }
  const numericYear = Number(year);
  if (!Number.isFinite(numericYear)) {
    return '';
  }
  if (numericYear < 0) {
    return `${Math.abs(numericYear)} a.c.`;
  }
  return String(numericYear);
}

export function renderStars(rating) {
  if (rating === null || rating === undefined || rating === '') {
    return '';
  }
  const filledCount = Math.round(Number(rating) / 2);
  let html = '';
  for (let i = 0; i < 5; i += 1) {
    html +=
      i < filledCount
        ? icon('starFilled', 'w-4 h-4 text-amber-400')
        : icon('star', 'w-4 h-4 text-ink-muted/40');
  }
  return html;
}

export function createCoverFallbackHtml(title, large = false) {
  const iconSize = large ? 'w-10 h-10' : 'w-8 h-8';
  const textSize = large ? 'text-sm' : 'text-xs';
  return `
    <div class="cover-fallback w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center bg-gradient-to-br from-surface-hover to-canvas text-ink-muted select-none">
      ${icon('bookOpen', `${iconSize} opacity-45`)}
      <span class="${textSize} font-medium line-clamp-3 opacity-75">${escapeHtml(title || 'No Cover')}</span>
    </div>
  `;
}

export function attachCoverFallback(container, title, large = false) {
  const img = container.querySelector('img[data-cover-img]');
  if (!img) return;
  img.addEventListener('error', () => {
    const wrapper = img.parentElement;
    if (wrapper) {
      img.remove();
      wrapper.insertAdjacentHTML('afterbegin', createCoverFallbackHtml(title, large));
    }
  });
}

export function debounce(fn, delayMs = 180) {
  let timerId = null;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn(...args), delayMs);
  };
}

export function setButtonLoading(button, isLoading, loadingText = 'Saving...') {
  if (!button) return;
  if (isLoading) {
    button.dataset.originalHtml = button.innerHTML;
    button.disabled = true;
    button.classList.add('opacity-75', 'cursor-not-allowed');
    button.innerHTML = `<span class="inline-flex items-center justify-center gap-2">${icon('loader', 'w-4 h-4 icon-spin')} ${escapeHtml(loadingText)}</span>`;
  } else {
    button.disabled = false;
    button.classList.remove('opacity-75', 'cursor-not-allowed');
    if (button.dataset.originalHtml !== undefined) {
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
    }
  }
}
