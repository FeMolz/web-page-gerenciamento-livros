import { BOOKS_API_URL, apiRequest } from '../api.js';
import { createBookCard } from '../components/book-card.js';
import { state } from '../state.js';
import { confirmDialog, openModal } from '../ui/modal.js';
import { showToast } from '../ui/toast.js';
import { debounce, escapeHtml, setButtonLoading } from '../utils/dom.js';
import {
  cleanGenreLabel,
  collectGenreCounts,
  findSimilarGenreGroups,
  normalizeGenreKey
} from '../utils/genres.js';
import { icon } from '../utils/icons.js';

let viewCallbacks = {};
let activeManageTab = 'suggested';
const selectedManageGenres = new Set();

export function initGenresView(callbacks) {
  viewCallbacks = callbacks;

  const searchIcon = document.getElementById('genreSearchIcon');
  if (searchIcon) searchIcon.innerHTML = icon('search', 'w-4 h-4');

  const bannerIcon = document.getElementById('similarGenresBannerIcon');
  if (bannerIcon) bannerIcon.innerHTML = icon('sparkles', 'w-4 h-4');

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

  document.getElementById('clearGenresBtn')?.addEventListener('click', () => {
    state.selectedGenres.clear();
    renderGenresView();
  });

  document.getElementById('openManageGenresBtn')?.addEventListener('click', () => {
    const similarGroups = findSimilarGenreGroups(collectGenreCounts(state.books));
    openManageGenresModal(similarGroups.length > 0 ? 'suggested' : 'all');
  });

  document.getElementById('reviewSimilarGenresBtn')?.addEventListener('click', () => {
    openManageGenresModal('suggested');
  });

  document.querySelectorAll('[data-manage-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      switchManageTab(tabBtn.getAttribute('data-manage-tab'));
    });
  });
}

function renderSimilarBanner(genreCounts) {
  const banner = document.getElementById('similarGenresBanner');
  const textEl = document.getElementById('similarGenresBannerText');
  if (!banner || !textEl) return;

  const similarGroups = findSimilarGenreGroups(genreCounts);
  if (similarGroups.length === 0) {
    banner.classList.add('hidden');
    banner.classList.remove('flex');
    return;
  }

  const groupWord = similarGroups.length === 1 ? 'group' : 'groups';
  textEl.innerHTML = `<strong class="font-semibold">${similarGroups.length} ${groupWord}</strong> of similar or duplicate genres detected. Merge them to keep your library tidy.`;
  banner.classList.remove('hidden');
  banner.classList.add('flex');
}

function renderGenreChips() {
  const chipsContainer = document.getElementById('genreChips');
  const clearBtn = document.getElementById('clearGenresBtn');
  if (!chipsContainer) return;

  const allGenres = collectGenreCounts(state.books).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  renderSimilarBanner(allGenres);

  const visibleGenres = state.genreSearchQuery
    ? allGenres.filter((item) =>
        item.key.includes(normalizeGenreKey(state.genreSearchQuery))
      )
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

  visibleGenres.forEach(({ name, count }) => {
    const isSelected = state.selectedGenres.has(name);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
      isSelected
        ? 'bg-accent text-white border-accent'
        : 'bg-input text-ink-secondary border-border-subtle hover:border-border-strong hover:text-ink'
    }`;
    chip.innerHTML = `
      <span>${escapeHtml(name)}</span>
      <span class="text-[11px] ${isSelected ? 'text-white/80' : 'text-ink-muted'}">${count}</span>
    `;
    chip.addEventListener('click', () => {
      if (state.selectedGenres.has(name)) {
        state.selectedGenres.delete(name);
      } else {
        state.selectedGenres.add(name);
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

  // Keep manage modal synced if it is currently open
  const manageModal = document.getElementById('manageGenresModal');
  if (manageModal && !manageModal.classList.contains('hidden')) {
    renderManageGenresModalContent();
  }
}

function openManageGenresModal(defaultTab = 'suggested') {
  selectedManageGenres.clear();
  activeManageTab = defaultTab;
  switchManageTab(defaultTab);
  openModal('manageGenresModal');
}

function switchManageTab(tab) {
  activeManageTab = tab;

  document.querySelectorAll('[data-manage-tab]').forEach((btn) => {
    const isActive = btn.getAttribute('data-manage-tab') === tab;
    btn.classList.toggle('bg-accent', isActive);
    btn.classList.toggle('text-white', isActive);
    btn.classList.toggle('text-ink-muted', !isActive);
    btn.classList.toggle('hover:text-ink', !isActive);
  });

  const suggestedPanel = document.getElementById('manageGenresSuggestedPanel');
  const allPanel = document.getElementById('manageGenresAllPanel');

  if (tab === 'suggested') {
    suggestedPanel.classList.remove('hidden');
    allPanel.classList.add('hidden');
    allPanel.classList.remove('flex');
  } else {
    suggestedPanel.classList.add('hidden');
    allPanel.classList.remove('hidden');
    allPanel.classList.add('flex');
  }

  renderManageGenresModalContent();
}

function renderManageGenresModalContent() {
  const genreCounts = collectGenreCounts(state.books);
  const similarGroups = findSimilarGenreGroups(genreCounts);

  const badge = document.getElementById('suggestedMergesCountBadge');
  if (badge) {
    if (similarGroups.length > 0) {
      badge.textContent = String(similarGroups.length);
      badge.classList.remove('hidden');
      badge.className = `px-2 py-0.5 rounded-full text-[11px] font-semibold ${
        activeManageTab === 'suggested'
          ? 'bg-white/20 text-white'
          : 'bg-accent-soft text-accent'
      }`;
    } else {
      badge.classList.add('hidden');
    }
  }

  if (activeManageTab === 'suggested') {
    renderSuggestedMergesPanel(similarGroups);
  } else {
    renderAllGenresPanel(genreCounts);
  }
}

function renderSuggestedMergesPanel(similarGroups) {
  const container = document.getElementById('manageGenresSuggestedPanel');
  if (!container) return;

  container.innerHTML = '';

  if (similarGroups.length === 0) {
    container.innerHTML = `
      <div class="flex flex-col items-center justify-center text-center py-12 px-4 text-ink-muted gap-3">
        ${icon('checkCircle', 'w-10 h-10 text-success opacity-80')}
        <p class="text-sm font-medium text-ink">Your genres look clean!</p>
        <p class="text-xs max-w-sm">No duplicate spellings, synonyms, or typos were detected. You can still rename or merge any genres manually in the "All Genres" tab.</p>
      </div>
    `;
    return;
  }

  similarGroups.forEach((group, groupIndex) => {
    const card = document.createElement('div');
    card.className = 'rounded-2xl bg-surface border border-border-subtle p-4 space-y-3.5';

    const inputId = `suggestedTarget_${groupIndex}`;
    const sourceNames = group.items.map((item) => item.name);

    card.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 text-xs font-medium text-accent">
          ${icon('gitMerge', 'w-3.5 h-3.5')}
          <span>${escapeHtml(group.reason)}</span>
        </span>
        <span class="text-xs text-ink-muted">${group.items.length} variations</span>
      </div>

      <div class="flex flex-wrap gap-1.5">
        ${group.items
          .map(
            (item) => `
            <button type="button" data-pick-target="${escapeHtml(item.name)}"
              title="Click to use as target name"
              class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-input hover:bg-surface-hover border border-border-subtle text-ink-secondary transition-colors">
              <span>${escapeHtml(item.name)}</span>
              <span class="text-[11px] text-ink-muted">(${item.count})</span>
            </button>
          `
          )
          .join('')}
      </div>

      <form class="flex flex-col sm:flex-row gap-2 sm:items-center pt-1">
        <label for="${inputId}" class="text-xs text-ink-muted shrink-0">Merge into:</label>
        <input type="text" id="${inputId}" value="${escapeHtml(group.recommendedTarget)}" required maxlength="100"
          class="flex-1 px-3 py-1.5 rounded-xl bg-input border border-border-subtle text-sm text-ink focus:outline-none focus:border-accent">
        <button type="submit"
          class="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors shrink-0">
          ${icon('gitMerge', 'w-3.5 h-3.5')}
          <span>Merge</span>
        </button>
      </form>
    `;

    const targetInput = card.querySelector(`#${inputId}`);
    card.querySelectorAll('[data-pick-target]').forEach((chipBtn) => {
      chipBtn.addEventListener('click', () => {
        targetInput.value = chipBtn.getAttribute('data-pick-target');
        targetInput.focus();
      });
    });

    const form = card.querySelector('form');
    const submitBtn = form.querySelector('button[type="submit"]');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      await executeMergeGenres(sourceNames, targetInput.value, submitBtn);
    });

    container.appendChild(card);
  });
}

function renderAllGenresPanel(genreCounts) {
  const listEl = document.getElementById('manageGenresAllList');
  if (!listEl) return;

  // Prune selections that no longer exist
  const existingNames = new Set(genreCounts.map((item) => item.name));
  for (const name of Array.from(selectedManageGenres)) {
    if (!existingNames.has(name)) {
      selectedManageGenres.delete(name);
    }
  }

  listEl.innerHTML = '';

  if (genreCounts.length === 0) {
    listEl.innerHTML =
      '<p class="py-10 text-center text-sm text-ink-muted">No genres registered yet.</p>';
    renderManageActionBar(genreCounts);
    return;
  }

  genreCounts.forEach((item) => {
    const isChecked = selectedManageGenres.has(item.name);
    const row = document.createElement('label');
    row.className = `flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border cursor-pointer transition-colors ${
      isChecked
        ? 'bg-accent-soft border-accent/35'
        : 'bg-surface border-border-subtle hover:bg-surface-hover'
    }`;

    row.innerHTML = `
      <span class="flex items-center gap-3 min-w-0">
        <input type="checkbox" class="w-4 h-4 rounded accent-[var(--accent)]" ${isChecked ? 'checked' : ''}>
        <span class="text-sm font-medium text-ink truncate">${escapeHtml(item.name)}</span>
      </span>
      <span class="text-xs text-ink-muted shrink-0">${item.count} ${item.count === 1 ? 'book' : 'books'}</span>
    `;

    row.querySelector('input').addEventListener('change', (event) => {
      if (event.target.checked) {
        selectedManageGenres.add(item.name);
      } else {
        selectedManageGenres.delete(item.name);
      }
      renderAllGenresPanel(genreCounts);
    });

    listEl.appendChild(row);
  });

  renderManageActionBar(genreCounts);
}

function renderManageActionBar(genreCounts) {
  const actionBar = document.getElementById('manageGenresActionBar');
  if (!actionBar) return;

  const selected = Array.from(selectedManageGenres);
  if (selected.length === 0) {
    actionBar.classList.add('hidden');
    actionBar.innerHTML = '';
    return;
  }

  actionBar.classList.remove('hidden');

  // Default target is the most frequent among selected genres
  const countMap = new Map(genreCounts.map((item) => [item.name, item.count]));
  const sortedSelected = [...selected].sort(
    (a, b) => (countMap.get(b) || 0) - (countMap.get(a) || 0)
  );
  const defaultTarget = sortedSelected[0];
  const isSingle = selected.length === 1;

  actionBar.innerHTML = `
    <div class="flex items-center justify-between text-xs text-ink-muted">
      <span><strong class="text-ink">${selected.length}</strong> ${isSingle ? 'genre' : 'genres'} selected</span>
      <button type="button" id="clearManageSelectionBtn" class="text-accent hover:underline">Clear selection</button>
    </div>
    <form id="manualGenreMergeForm" class="flex flex-col sm:flex-row gap-2">
      <input type="text" id="manualTargetGenreInput" value="${escapeHtml(defaultTarget)}" required maxlength="100"
        placeholder="${isSingle ? 'New genre name...' : 'Target genre name...'}"
        class="flex-1 px-3 py-2 rounded-xl bg-input border border-border-subtle text-sm text-ink focus:outline-none focus:border-accent">
      <div class="flex items-center gap-2">
        <button type="submit" id="manualMergeSubmitBtn"
          class="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors">
          ${icon(isSingle ? 'pencil' : 'gitMerge', 'w-3.5 h-3.5')}
          <span>${isSingle ? 'Rename' : 'Merge'}</span>
        </button>
        ${
          isSingle
            ? `<button type="button" id="manualRemoveGenreBtn"
                class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-danger/30 bg-danger-soft text-danger hover:bg-danger hover:text-white text-xs font-semibold transition-colors">
                ${icon('trash', 'w-3.5 h-3.5')}
                <span>Remove</span>
              </button>`
            : ''
        }
      </div>
    </form>
  `;

  actionBar.querySelector('#clearManageSelectionBtn')?.addEventListener('click', () => {
    selectedManageGenres.clear();
    renderAllGenresPanel(genreCounts);
  });

  const form = actionBar.querySelector('#manualGenreMergeForm');
  const targetInput = actionBar.querySelector('#manualTargetGenreInput');
  const submitBtn = actionBar.querySelector('#manualMergeSubmitBtn');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    await executeMergeGenres(selected, targetInput.value, submitBtn);
  });

  if (isSingle) {
    const removeBtn = actionBar.querySelector('#manualRemoveGenreBtn');
    removeBtn?.addEventListener('click', async () => {
      await executeRemoveGenre(selected[0], removeBtn);
    });
  }
}

async function executeMergeGenres(sourceGenres, rawTargetGenre, button) {
  const targetGenre = cleanGenreLabel(rawTargetGenre);
  if (!targetGenre) {
    showToast('Please provide a valid target genre name.', 'error');
    return;
  }

  setButtonLoading(button, true, 'Updating...');
  try {
    const data = await apiRequest(`${BOOKS_API_URL}/genres/merge`, {
      method: 'PATCH',
      body: { sourceGenres, targetGenre }
    });

    // Update active filter selection if any source genre was selected
    let hadSelectedSource = false;
    for (const source of sourceGenres) {
      if (state.selectedGenres.delete(source)) {
        hadSelectedSource = true;
      }
    }
    if (hadSelectedSource) {
      state.selectedGenres.add(targetGenre);
    }

    selectedManageGenres.clear();
    await viewCallbacks.onGenresMutated?.();

    const modifiedCount = data.result?.modifiedCount ?? 0;
    const actionLabel = sourceGenres.length === 1 ? 'Renamed' : 'Merged';
    showToast(
      `${actionLabel} into "${targetGenre}" across ${modifiedCount} ${modifiedCount === 1 ? 'book' : 'books'}.`,
      'success'
    );
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    setButtonLoading(button, false);
  }
}

async function executeRemoveGenre(genreName, button) {
  const confirmed = await confirmDialog({
    title: 'Remove Genre',
    message: `Remove "${genreName}" from all books in your library? The books themselves will not be deleted.`,
    confirmLabel: 'Remove Genre',
    destructive: true
  });

  if (!confirmed) return;

  setButtonLoading(button, true, 'Removing...');
  try {
    const data = await apiRequest(
      `${BOOKS_API_URL}/genres/${encodeURIComponent(genreName)}`,
      { method: 'DELETE' }
    );

    state.selectedGenres.delete(genreName);
    selectedManageGenres.clear();
    await viewCallbacks.onGenresMutated?.();

    const modifiedCount = data.result?.modifiedCount ?? 0;
    showToast(
      `Removed "${genreName}" from ${modifiedCount} ${modifiedCount === 1 ? 'book' : 'books'}.`,
      'success'
    );
  } catch (error) {
    showToast(error.message, 'error');
  } finally {
    setButtonLoading(button, false);
  }
}
