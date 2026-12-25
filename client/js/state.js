const THEME_STORAGE_KEY = 'wbm-theme';

export const state = {
  books: [],
  isLoadingBooks: false,
  activeSection: 'allYears',
  searchQuery: '',
  statusFilter: 'all',
  selectedGenres: new Set(),
  genreSearchQuery: '',
  collapsedYears: new Set(),
  customAddedYears: new Set(),
  pendingRequestsCount: 0,
  selectedFriend: null,
  selectedFriendBooks: [],
  friendStatusFilter: 'all',
  theme: localStorage.getItem(THEME_STORAGE_KEY) || 'dark'
};

export function applyTheme(theme) {
  const resolved = theme === 'light' ? 'light' : 'dark';
  state.theme = resolved;
  localStorage.setItem(THEME_STORAGE_KEY, resolved);
  document.documentElement.classList.toggle('light', resolved === 'light');
  document.documentElement.classList.toggle('dark', resolved === 'dark');
}

export function toggleTheme() {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  return state.theme;
}

export function resetUserState() {
  state.books = [];
  state.searchQuery = '';
  state.statusFilter = 'all';
  state.selectedGenres.clear();
  state.genreSearchQuery = '';
  state.collapsedYears.clear();
  state.customAddedYears.clear();
  state.pendingRequestsCount = 0;
  state.selectedFriend = null;
  state.selectedFriendBooks = [];
  state.friendStatusFilter = 'all';
}
