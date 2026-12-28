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
  refreshFriendComparisonIfVisible,
  refreshPendingRequestsBadge
} from './views/friends.view.js';
import { initGenresView, renderGenresView } from './views/genres.view.js';
import {
  fetchAndRenderBooks,
  handleToggleFavorite,
  initLibraryView,
  openDetailsModal,
  openPrefilledBookModal
} from './views/library.view.js';

const SECTION_TITLES = {
  allYears: 'Reading Journey',
  favorites: 'Favorites',
  genres: 'Genres',
  friends: 'Friends'
};

function hydrateStaticIcons() {
  document.querySelectorAll('[data-nav-icon]').forEach((el) => {
    el.innerHTML = icon(el.getAttribute('data-nav-icon'), 'w-4 h-4');
  });

  document.querySelectorAll('[data-mobile-nav-icon]').forEach((el) => {
    el.innerHTML = icon(el.getAttribute('data-mobile-nav-icon'), 'w-5 h-5');
  });

  document.querySelectorAll('[data-btn-icon]').forEach((el) => {
    el.innerHTML = icon(el.getAttribute('data-btn-icon'), 'w-4 h-4');
  });

  document.querySelectorAll('[data-modal-close-icon]').forEach((el) => {
    el.innerHTML = icon('x', 'w-5 h-5');
  });

  const mobileLogoutBtn = document.getElementById('mobileLogoutBtn');
  if (mobileLogoutBtn) mobileLogoutBtn.innerHTML = icon('logOut', 'w-4 h-4');
}

function updateThemeButtonUI() {
  const iconEl = document.getElementById('themeToggleIcon');
  const labelEl = document.getElementById('themeToggleLabel');
  const mobileThemeBtn = document.getElementById('mobileThemeToggleBtn');
  const isDark = state.theme === 'dark';

  const iconSvg = icon(isDark ? 'sun' : 'moon', 'w-4 h-4');
  if (iconEl) iconEl.innerHTML = iconSvg;
  if (mobileThemeBtn) {
    mobileThemeBtn.innerHTML = iconSvg;
    mobileThemeBtn.setAttribute(
      'aria-label',
      isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'
    );
  }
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

function showSection(sectionId) {
  state.activeSection = sectionId;

  document.querySelectorAll('[data-view-section]').forEach((section) => {
    const isTarget = section.getAttribute('data-view-section') === sectionId;
    section.classList.toggle('hidden', !isTarget);
  });

  // Sync desktop sidebar active styles
  document.querySelectorAll('.sidebar-nav-item[data-nav-section]').forEach((btn) => {
    const isActive = btn.getAttribute('data-nav-section') === sectionId;
    btn.classList.toggle('bg-accent', isActive);
    btn.classList.toggle('text-white', isActive);
    btn.classList.toggle('shadow-sm', isActive);
    btn.classList.toggle('text-ink-secondary', !isActive);
    btn.classList.toggle('hover:text-ink', !isActive);
    btn.classList.toggle('hover:bg-surface-hover', !isActive);
  });

  // Sync mobile bottom tab bar active styles
  document.querySelectorAll('.mobile-nav-item[data-nav-section]').forEach((btn) => {
    const isActive = btn.getAttribute('data-nav-section') === sectionId;
    btn.classList.toggle('text-accent', isActive);
    btn.classList.toggle('text-ink-muted', !isActive);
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

  window.scrollTo({ top: 0, behavior: 'instant' });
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
  } else if (state.activeSection === 'friends') {
    refreshFriendComparisonIfVisible();
  }
}

function performLogout() {
  clearToken();
  resetUserState();
  renderAuthenticatedShell();
  showToast('You have been logged out.', 'info');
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
    onOpenDetails: openDetailsModal,
    onSaveToLibrary: (friendBook) => {
      openPrefilledBookModal(friendBook);
    }
  });

  // Navigation clicks (both desktop sidebar and mobile bottom tab bar)
  document.querySelectorAll('[data-nav-section]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-nav-section');
      showSection(target);
    });
  });

  // Theme toggles (desktop sidebar + mobile top bar)
  const handleThemeToggle = () => {
    toggleTheme();
    updateThemeButtonUI();
  };
  document.getElementById('themeToggleBtn')?.addEventListener('click', handleThemeToggle);
  document.getElementById('mobileThemeToggleBtn')?.addEventListener('click', handleThemeToggle);

  // Logout (desktop sidebar + mobile top bar)
  document.getElementById('logoutBtn')?.addEventListener('click', performLogout);
  document.getElementById('mobileLogoutBtn')?.addEventListener('click', performLogout);

  renderAuthenticatedShell();
}

document.addEventListener('DOMContentLoaded', bootstrap);
