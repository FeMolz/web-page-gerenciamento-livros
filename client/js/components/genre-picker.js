import { escapeHtml } from '../utils/dom.js';
import {
  cleanGenreLabel,
  collectGenreCounts,
  getGenreSuggestions,
  normalizeGenreKey
} from '../utils/genres.js';
import { icon } from '../utils/icons.js';

export function createGenrePicker(containerEl, { getBooks }) {
  let selectedGenres = [];
  let isOpen = false;
  let activeIndex = -1;
  let renderedItems = [];

  containerEl.innerHTML = `
    <div class="relative" data-genre-picker-root>
      <div data-genre-picker-box
        class="min-h-[42px] flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-input border border-border-subtle focus-within:border-accent transition-colors cursor-text">
        <div data-genre-chips class="contents"></div>
        <input type="text" id="genresPickerInput" autocomplete="off"
          placeholder="Type to search or add genres..."
          aria-label="Genres"
          class="flex-1 min-w-[140px] bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none py-0.5 px-1">
      </div>
      <div data-genre-dropdown
        class="hidden absolute left-0 right-0 top-full mt-1.5 z-30 max-h-56 overflow-y-auto rounded-xl bg-elevated border border-border-subtle shadow-xl p-1.5 space-y-0.5">
      </div>
    </div>
  `;

  const root = containerEl.querySelector('[data-genre-picker-root]');
  const box = containerEl.querySelector('[data-genre-picker-box]');
  const chipsContainer = containerEl.querySelector('[data-genre-chips]');
  const input = containerEl.querySelector('#genresPickerInput');
  const dropdown = containerEl.querySelector('[data-genre-dropdown]');

  function addGenre(rawLabel) {
    const cleaned = cleanGenreLabel(rawLabel);
    if (!cleaned) return;

    const targetKey = normalizeGenreKey(cleaned);
    const alreadySelected = selectedGenres.some(
      (genre) => normalizeGenreKey(genre) === targetKey
    );
    if (alreadySelected) {
      input.value = '';
      renderDropdown();
      return;
    }

    // Prefer user's existing canonical casing if they already use this exact normalized key
    const existingMatch = collectGenreCounts(getBooks()).find(
      (item) => item.key === targetKey
    );
    selectedGenres.push(existingMatch ? existingMatch.name : cleaned);
    input.value = '';
    activeIndex = -1;
    renderChips();
    renderDropdown();
  }

  function removeGenre(index) {
    selectedGenres.splice(index, 1);
    renderChips();
    renderDropdown();
  }

  function renderChips() {
    chipsContainer.innerHTML = '';
    selectedGenres.forEach((genre, index) => {
      const chip = document.createElement('span');
      chip.className =
        'inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full text-xs font-medium bg-accent-soft text-accent border border-accent/25';
      chip.innerHTML = `
        <span>${escapeHtml(genre)}</span>
        <button type="button" aria-label="Remove ${escapeHtml(genre)}"
          class="p-0.5 rounded-full hover:bg-accent/20 transition-colors">
          ${icon('x', 'w-3 h-3')}
        </button>
      `;
      chip.querySelector('button').addEventListener('click', (event) => {
        event.stopPropagation();
        removeGenre(index);
        input.focus();
      });
      chipsContainer.appendChild(chip);
    });

    input.placeholder =
      selectedGenres.length > 0 ? 'Add another...' : 'Type to search or add genres...';
  }

  function openDropdown() {
    isOpen = true;
    dropdown.classList.remove('hidden');
    renderDropdown();
  }

  function closeDropdown() {
    isOpen = false;
    activeIndex = -1;
    dropdown.classList.add('hidden');
  }

  function renderDropdown() {
    if (!isOpen) return;

    const userGenreCounts = collectGenreCounts(getBooks());
    const { suggestions, canCreate, createLabel } = getGenreSuggestions(
      input.value,
      selectedGenres,
      userGenreCounts
    );

    renderedItems = [
      ...suggestions.map((item) => ({
        type: item.source,
        label: item.label,
        hint: item.hint
      })),
      ...(canCreate
        ? [{ type: 'create', label: createLabel, hint: 'Create new' }]
        : [])
    ];

    if (activeIndex >= renderedItems.length) {
      activeIndex = renderedItems.length - 1;
    }

    dropdown.innerHTML = '';

    if (renderedItems.length === 0) {
      dropdown.innerHTML =
        '<p class="px-3 py-2 text-xs text-ink-muted">No more suggestions available.</p>';
      return;
    }

    renderedItems.forEach((item, index) => {
      const isHighlighted = index === activeIndex;
      const optionBtn = document.createElement('button');
      optionBtn.type = 'button';
      optionBtn.className = `w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors ${
        isHighlighted
          ? 'bg-accent text-white'
          : 'text-ink hover:bg-surface-hover'
      }`;

      const leftHtml =
        item.type === 'create'
          ? `<span class="inline-flex items-center gap-1.5 font-medium">${icon('plus', 'w-3.5 h-3.5')} Create "${escapeHtml(item.label)}"</span>`
          : `<span class="font-medium truncate">${escapeHtml(item.label)}</span>`;

      optionBtn.innerHTML = `
        ${leftHtml}
        <span class="text-[11px] shrink-0 ${
          isHighlighted ? 'text-white/80' : 'text-ink-muted'
        }">${escapeHtml(item.hint)}</span>
      `;

      optionBtn.addEventListener('mousedown', (event) => {
        event.preventDefault();
        addGenre(item.label);
        input.focus();
      });

      dropdown.appendChild(optionBtn);
    });
  }

  box.addEventListener('click', () => {
    input.focus();
    openDropdown();
  });

  input.addEventListener('focus', () => {
    openDropdown();
  });

  input.addEventListener('input', () => {
    activeIndex = 0;
    openDropdown();
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        openDropdown();
      }
      if (renderedItems.length > 0) {
        activeIndex = (activeIndex + 1) % renderedItems.length;
        renderDropdown();
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (renderedItems.length > 0) {
        activeIndex = (activeIndex - 1 + renderedItems.length) % renderedItems.length;
        renderDropdown();
      }
      return;
    }

    if (event.key === 'Enter' || event.key === ',') {
      const raw = input.value.trim();
      if (event.key === ',' || raw.length > 0 || (isOpen && activeIndex >= 0)) {
        event.preventDefault();
        if (isOpen && activeIndex >= 0 && renderedItems[activeIndex]) {
          addGenre(renderedItems[activeIndex].label);
        } else if (raw.length > 0) {
          addGenre(raw);
        }
      }
      return;
    }

    if (event.key === 'Backspace' && input.value === '' && selectedGenres.length > 0) {
      removeGenre(selectedGenres.length - 1);
      return;
    }

    if (event.key === 'Escape' && isOpen) {
      event.stopPropagation();
      closeDropdown();
    }
  });

  document.addEventListener('click', (event) => {
    if (isOpen && !root.contains(event.target)) {
      closeDropdown();
    }
  });

  renderChips();

  return {
    getValue() {
      const pending = cleanGenreLabel(input.value);
      if (pending) {
        addGenre(pending);
      }
      return [...selectedGenres];
    },
    setValue(genres) {
      selectedGenres = [];
      input.value = '';
      const list = Array.isArray(genres) ? genres : [];
      for (const genre of list) {
        const cleaned = cleanGenreLabel(genre);
        if (!cleaned) continue;
        const key = normalizeGenreKey(cleaned);
        if (!selectedGenres.some((existing) => normalizeGenreKey(existing) === key)) {
          selectedGenres.push(cleaned);
        }
      }
      closeDropdown();
      renderChips();
    },
    clear() {
      selectedGenres = [];
      input.value = '';
      closeDropdown();
      renderChips();
    }
  };
}
