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
  friendsList: [],
  pendingRequests: [],
  pendingRequestsCount: 0,
  sentRequestIds: new Set(),
  activeFriendsSubTab: 'friends',
  friendsLocalFilter: '',
  selectedFriend: null,
  selectedFriendBooks: [],
  friendSearchQuery: '',
  friendStatusFilter: 'all',
  friendGenreFilter: 'all',
  friendSortMode: 'by_year',
  isMobileFriendDetailOpen: false,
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
  state.friendsList = [];
  state.pendingRequests = [];
  state.pendingRequestsCount = 0;
  state.sentRequestIds.clear();
  state.activeFriendsSubTab = 'friends';
  state.friendsLocalFilter = '';
  state.selectedFriend = null;
  state.selectedFriendBooks = [];
  state.friendSearchQuery = '';
  state.friendStatusFilter = 'all';
  state.friendGenreFilter = 'all';
  state.friendSortMode = 'by_year';
  state.isMobileFriendDetailOpen = false;
}
