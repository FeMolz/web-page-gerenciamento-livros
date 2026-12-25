import { clearToken, getToken, setUnauthorizedHandler } from './api.js';
import { applyTheme, resetUserState, state, toggleTheme } from './state.js';
import { initModalSystem } from './ui/modal.js';
import { showToast } from './ui/toast.js';
import { icon } from './utils/icons.js';
import { initAuthView } from './views/auth.view.js';
import { renderFavoritesView } from './views/favorites.view.js';
import {
  initFriendsView,
  loadFriendsView,
  refreshPendingRequestsBadge
} from './views/friends.view.js';
import { initGenresView, renderGenresView } from './views/genres.view.js';
import {
  fetchAndRenderBooks,
  handleToggleFavorite,
  initLibraryView,
  openDetailsModal
} from './views/library.view.js';

const SECTION_TITLES = {
  allYears: 'Reading Journey',
  favorites: 'Favorites',
  genres: 'Genres',
  friends: 'Friends'
};

function hydrateStaticIcons() {
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  if (mobileMenuBtn) mobileMenuBtn.innerHTML = icon('menu', 'w-5 h-5');

  const mobileCloseBtn = document.getElementById('mobileCloseSidebarBtn');
  if (mobileCloseBtn) mobileCloseBtn.innerHTML = icon('x', 'w-5 h-5');

  document.querySelectorAll('[data-nav-icon]').forEach((el) => {
    el.innerHTML = icon(el.getAttribute('data-nav-icon'), 'w-4 h-4');
  });

  document.querySelectorAll('[data-btn-icon]').forEach((el) => {
    el.innerHTML = icon(el.getAttribute('data-btn-icon'), 'w-4 h-4');
  });

  document.querySelectorAll('[data-modal-close-icon]').forEach((el) => {
    el.innerHTML = icon('x', 'w-5 h-5');
  });
}

function updateThemeButtonUI() {
  const iconEl = document.getElementById('themeToggleIcon');
  const labelEl = document.getElementById('themeToggleLabel');
  const isDark = state.theme === 'dark';

  if (iconEl) iconEl.innerHTML = icon(isDark ? 'sun' : 'moon', 'w-4 h-4');
  if (labelEl) labelEl.textContent = isDark ? 'Light Mode' : 'Dark Mode';
}

function updateSidebarCounts() {
  const booksCountEl = document.getElementById('navBooksCount');
  const favCountEl = document.getElementById('navFavoritesCount');

  if (booksCountEl) booksCountEl.textContent = String(state.books.length);
  if (favCountEl) {
    const favoritesCount = state.books.filter((book) => book.isFavorite).length;
    favCountEl.textContent = String(favoritesCount);
  }
}

function setMobileSidebarOpen(isOpen) {
  const sidebar = document.getElementById('appSidebar');
  const overlay = document.getElementById('mobileOverlay');
  if (!sidebar || !overlay) return;

  sidebar.classList.toggle('-translate-x-full', !isOpen);
  overlay.classList.toggle('hidden', !isOpen);
}

function showSection(sectionId) {
  state.activeSection = sectionId;

  document.querySelectorAll('[data-view-section]').forEach((section) => {
    const isTarget = section.getAttribute('data-view-section') === sectionId;
    section.classList.toggle('hidden', !isTarget);
  });

  document.querySelectorAll('[data-nav-section]').forEach((btn) => {
    const isActive = btn.getAttribute('data-nav-section') === sectionId;
    btn.classList.toggle('bg-accent', isActive);
    btn.classList.toggle('text-white', isActive);
    btn.classList.toggle('shadow-sm', isActive);
    btn.classList.toggle('text-ink-secondary', !isActive);
    btn.classList.toggle('hover:text-ink', !isActive);
    btn.classList.toggle('hover:bg-surface-hover', !isActive);
  });

  const mobileTitle = document.getElementById('mobileHeaderTitle');
  if (mobileTitle) {
    mobileTitle.textContent = SECTION_TITLES[sectionId] || 'Book Manager';
  }

  if (sectionId === 'favorites') {
    renderFavoritesView({
      onOpenDetails: openDetailsModal,
      onToggleFavorite: handleToggleFavorite
    });
  } else if (sectionId === 'genres') {
    renderGenresView();
  } else if (sectionId === 'friends') {
    void loadFriendsView();
  }
}

function renderAuthenticatedShell() {
  const hasToken = Boolean(getToken());
  const authSection = document.getElementById('authSection');
  const appShell = document.getElementById('appShell');

  if (!hasToken) {
    authSection.classList.remove('hidden');
    authSection.classList.add('flex');
    appShell.classList.add('hidden');
    appShell.classList.remove('flex');
    return;
  }

  authSection.classList.add('hidden');
  authSection.classList.remove('flex');
  appShell.classList.remove('hidden');
  appShell.classList.add('flex');

  showSection(state.activeSection || 'allYears');
  void fetchAndRenderBooks();
  void refreshPendingRequestsBadge();
}

function handleBooksUpdated() {
  updateSidebarCounts();

  if (state.activeSection === 'favorites') {
    renderFavoritesView({
      onOpenDetails: openDetailsModal,
      onToggleFavorite: handleToggleFavorite
    });
  } else if (state.activeSection === 'genres') {
    renderGenresView();
  }
}

function bootstrap() {
  applyTheme(state.theme);
  hydrateStaticIcons();
  updateThemeButtonUI();
  initModalSystem();

  setUnauthorizedHandler(() => {
    resetUserState();
    renderAuthenticatedShell();
    showToast('Session expired. Please sign in again.', 'info');
  });

  initAuthView({
    onAuthenticated: () => {
      state.activeSection = 'allYears';
      renderAuthenticatedShell();
    }
  });

  initLibraryView({
    onBooksChanged: handleBooksUpdated,
    onSelectGenreTag: (genre) => {
      state.selectedGenres.clear();
      state.selectedGenres.add(genre);
      showSection('genres');
    }
  });

  initGenresView({
    onOpenDetails: openDetailsModal,
    onToggleFavorite: handleToggleFavorite,
    onGenresMutated: fetchAndRenderBooks
  });

  initFriendsView({
    onOpenDetails: openDetailsModal
  });

  // Navigation clicks
  document.querySelectorAll('[data-nav-section]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-nav-section');
      showSection(target);
      setMobileSidebarOpen(false);
    });
  });

  // Mobile drawer
  document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
    setMobileSidebarOpen(true);
  });
  document.getElementById('mobileCloseSidebarBtn')?.addEventListener('click', () => {
    setMobileSidebarOpen(false);
  });
  document.getElementById('mobileOverlay')?.addEventListener('click', () => {
    setMobileSidebarOpen(false);
  });

  // Theme toggle
  document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
    toggleTheme();
    updateThemeButtonUI();
  });

  // Logout
  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    clearToken();
    resetUserState();
    setMobileSidebarOpen(false);
    renderAuthenticatedShell();
    showToast('You have been logged out.', 'info');
  });

  renderAuthenticatedShell();
}

document.addEventListener('DOMContentLoaded', bootstrap);
