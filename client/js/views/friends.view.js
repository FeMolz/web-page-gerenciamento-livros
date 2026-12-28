import { FRIENDS_API_URL, apiRequest } from '../api.js';
import { createBookCard } from '../components/book-card.js';
import { state } from '../state.js';
import { confirmDialog } from '../ui/modal.js';
import { renderBookGridSkeleton, renderListSkeleton } from '../ui/skeleton.js';
import { showToast } from '../ui/toast.js';
import {
  debounce,
  escapeHtml,
  formatAuthors,
  setButtonLoading
} from '../utils/dom.js';
import { collectGenreCounts, normalizeGenreKey } from '../utils/genres.js';
import { icon } from '../utils/icons.js';

let callbacks = {};
let lastSearchResults = [];

const AVATAR_TONES = [
  'bg-indigo-500/15 text-indigo-400 border-indigo-500/25',
  'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  'bg-amber-500/15 text-amber-400 border-amber-500/25',
  'bg-rose-500/15 text-rose-400 border-rose-500/25',
  'bg-sky-500/15 text-sky-400 border-sky-500/25',
  'bg-violet-500/15 text-violet-400 border-violet-500/25',
  'bg-teal-500/15 text-teal-400 border-teal-500/25',
  'bg-orange-500/15 text-orange-400 border-orange-500/25'
];

function getInitials(name) {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function getAvatarTone(seed) {
  const text = String(seed || 'reader');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function normalizeBookKey(title) {
  return String(title || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function buildOwnBookLookup() {
  const lookup = new Map();
  for (const ownBook of state.books) {
    const key = normalizeBookKey(ownBook.title);
    if (!key) continue;
    if (!lookup.has(key)) {
      lookup.set(key, ownBook);
    }
  }
  return lookup;
}

export function initFriendsView(options) {
  callbacks = options;

  const searchIcon = document.getElementById('friendSearchIcon');
  if (searchIcon) searchIcon.innerHTML = icon('search', 'w-4 h-4');

  const localFilterIcon = document.getElementById('friendsLocalFilterIcon');
  if (localFilterIcon) localFilterIcon.innerHTML = icon('search', 'w-3.5 h-3.5');

  const backIcon = document.getElementById('mobileFriendBackIcon');
  if (backIcon) backIcon.innerHTML = icon('arrowLeft', 'w-4 h-4');

  document.querySelectorAll('[data-friends-tab-icon]').forEach((el) => {
    el.innerHTML = icon(el.getAttribute('data-friends-tab-icon'), 'w-3.5 h-3.5');
  });

  document.querySelectorAll('[data-friends-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchFriendsSubTab(btn.getAttribute('data-friends-tab'));
    });
  });

  document.getElementById('mobileFriendBackBtn')?.addEventListener('click', () => {
    state.isMobileFriendDetailOpen = false;
    updateFriendsResponsiveLayout();
  });

  const localFilterInput = document.getElementById('friendsLocalFilterInput');
  localFilterInput?.addEventListener(
    'input',
    debounce((event) => {
      state.friendsLocalFilter = event.target.value.trim().toLowerCase();
      renderFriendsList();
    }, 120)
  );

  document.getElementById('friendSearchForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await handleSearchUsers();
  });

  switchFriendsSubTab('friends');
}

function switchFriendsSubTab(tab) {
  state.activeFriendsSubTab = tab;

  document.querySelectorAll('[data-friends-tab]').forEach((btn) => {
    const isActive = btn.getAttribute('data-friends-tab') === tab;
    btn.classList.toggle('bg-accent', isActive);
    btn.classList.toggle('text-white', isActive);
    btn.classList.toggle('text-ink-muted', !isActive);
    btn.classList.toggle('hover:text-ink', !isActive);
  });

  document
    .getElementById('friendsSubPanelFriends')
    ?.classList.toggle('hidden', tab !== 'friends');
  document
    .getElementById('friendsSubPanelRequests')
    ?.classList.toggle('hidden', tab !== 'requests');
  document
    .getElementById('friendsSubPanelFind')
    ?.classList.toggle('hidden', tab !== 'find');

  if (tab === 'find') {
    document.getElementById('userSearchInput')?.focus();
  }

  updateRequestsBadgeUI();
}

function updateFriendsResponsiveLayout() {
  const hubPanel = document.getElementById('friendsHubPanel');
  const detailPanel = document.getElementById('friendDetailPanel');
  const pageHeader = document.getElementById('friendsPageHeader');
  if (!hubPanel || !detailPanel) return;

  const showMobileDetail =
    state.isMobileFriendDetailOpen && Boolean(state.selectedFriend);

  if (showMobileDetail) {
    hubPanel.classList.add('hidden', 'lg:flex');
    hubPanel.classList.remove('flex');
    detailPanel.classList.remove('hidden');
    detailPanel.classList.add('block');
    pageHeader?.classList.add('hidden', 'lg:flex');
  } else {
    hubPanel.classList.remove('hidden', 'lg:flex');
    hubPanel.classList.add('flex');
    detailPanel.classList.add('hidden', 'lg:block');
    detailPanel.classList.remove('block');
    pageHeader?.classList.remove('hidden', 'lg:flex');
  }
}

export async function refreshPendingRequestsBadge() {
  try {
    const requests = await apiRequest(`${FRIENDS_API_URL}/requests`);
    state.pendingRequests = Array.isArray(requests) ? requests : [];
    state.pendingRequestsCount = state.pendingRequests.length;
    updateRequestsBadgeUI();
    return state.pendingRequests;
  } catch {
    return [];
  }
}

function updateRequestsBadgeUI() {
  const count = state.pendingRequestsCount;
  const navBadge = document.getElementById('navFriendRequestsBadge');
  const mobileBadge = document.getElementById('mobileFriendRequestsBadge');
  const tabBadge = document.getElementById('requestsTabBadge');

  for (const badge of [navBadge, mobileBadge]) {
    if (!badge) continue;
    if (count > 0) {
      badge.textContent = String(count);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  if (tabBadge) {
    if (count > 0) {
      tabBadge.textContent = String(count);
      tabBadge.classList.remove('hidden');
      tabBadge.className = `px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
        state.activeFriendsSubTab === 'requests'
          ? 'bg-white/25 text-white'
          : 'bg-accent text-white'
      }`;
    } else {
      tabBadge.classList.add('hidden');
    }
  }
}

export async function loadFriendsView() {
  const friendsListEl = document.getElementById('friendsList');
  if (friendsListEl && state.friendsList.length === 0) {
    friendsListEl.innerHTML = renderListSkeleton(3);
  }

  const [requests] = await Promise.all([
    refreshPendingRequestsBadge(),
    fetchFriends()
  ]);

  renderRequests(requests);

  // If user has pending requests and no friend open yet, gently keep them visible
  if (state.selectedFriend) {
    const stillFriend = state.friendsList.find(
      (item) => item._id === state.selectedFriend._id
    );
    if (stillFriend) {
      state.selectedFriend = stillFriend;
      renderFriendBooksView();
    } else {
      state.selectedFriend = null;
      state.selectedFriendBooks = [];
      state.isMobileFriendDetailOpen = false;
      renderFriendsOverviewCanvas();
    }
  } else {
    renderFriendsOverviewCanvas();
  }

  updateFriendsResponsiveLayout();
}

export function refreshFriendComparisonIfVisible() {
  if (state.activeSection === 'friends' && state.selectedFriend) {
    renderFriendBooksView();
  }
}

async function fetchFriends() {
  try {
    const friends = await apiRequest(FRIENDS_API_URL);
    state.friendsList = Array.isArray(friends) ? friends : [];
    renderFriendsList();
  } catch (error) {
    showToast(`Failed to load friends: ${error.message}`, 'error');
  }
}

function renderFriendsList() {
  const container = document.getElementById('friendsList');
  const countEl = document.getElementById('friendsTabCount');
  const filterWrap = document.getElementById('friendsLocalFilterWrap');
  if (!container) return;

  const friends = state.friendsList;
  if (countEl) countEl.textContent = String(friends.length);
  if (filterWrap) {
    filterWrap.classList.toggle('hidden', friends.length < 4);
  }

  const filtered = state.friendsLocalFilter
    ? friends.filter(
        (friend) =>
          friend.name.toLowerCase().includes(state.friendsLocalFilter) ||
          friend.email.toLowerCase().includes(state.friendsLocalFilter)
      )
    : friends;

  container.innerHTML = '';

  if (friends.length === 0) {
    container.innerHTML = `
      <div class="text-center py-8 px-3 space-y-3">
        <div class="w-11 h-11 rounded-2xl bg-surface-hover mx-auto flex items-center justify-center text-ink-muted">
          ${icon('users', 'w-5 h-5')}
        </div>
        <div class="space-y-1">
          <p class="text-sm font-medium text-ink">No friends yet</p>
          <p class="text-xs text-ink-muted">Search by name to connect and explore their books.</p>
        </div>
        <button type="button" id="emptyGoFindFriendsBtn"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors">
          ${icon('userPlus', 'w-3.5 h-3.5')}
          <span>Find Friends</span>
        </button>
      </div>
    `;
    container.querySelector('#emptyGoFindFriendsBtn')?.addEventListener('click', () => {
      switchFriendsSubTab('find');
    });
    return;
  }

  if (filtered.length === 0) {
    container.innerHTML =
      '<p class="text-xs text-ink-muted text-center py-6">No friends match that filter.</p>';
    return;
  }

  filtered.forEach((friend) => {
    const isActive = state.selectedFriend?._id === friend._id;
    const avatarTone = getAvatarTone(friend.email || friend.name);

    const card = document.createElement('div');
    card.className = `flex items-center justify-between gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
      isActive
        ? 'bg-accent-soft border-accent/40'
        : 'bg-input/50 border-border-subtle hover:bg-surface-hover'
    }`;

    card.innerHTML = `
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-10 h-10 rounded-full border font-semibold text-xs flex items-center justify-center shrink-0 ${avatarTone}">
          ${escapeHtml(getInitials(friend.name))}
        </div>
        <div class="min-w-0">
          <p class="text-sm font-medium text-ink truncate">${escapeHtml(friend.name)}</p>
          <p class="text-xs text-ink-muted truncate">${escapeHtml(friend.email)}</p>
        </div>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        <button type="button" data-unfriend-btn aria-label="Remove ${escapeHtml(friend.name)}" title="Unfriend"
          class="p-2 rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors">
          ${icon('userMinus', 'w-4 h-4')}
        </button>
        <span class="text-ink-muted">${icon('chevronRight', 'w-4 h-4')}</span>
      </div>
    `;

    card.addEventListener('click', () => {
      selectFriend(friend);
    });

    card.querySelector('[data-unfriend-btn]').addEventListener('click', (event) => {
      event.stopPropagation();
      void handleUnfriendUser(friend);
    });

    container.appendChild(card);
  });
}

function selectFriend(friend) {
  state.selectedFriend = friend;
  state.friendSearchQuery = '';
  state.friendStatusFilter = 'all';
  state.friendGenreFilter = 'all';
  state.friendSortMode = 'by_year';
  state.isMobileFriendDetailOpen = true;

  renderFriendsList();
  updateFriendsResponsiveLayout();
  void loadFriendBooks(friend);

  if (window.innerWidth < 1024) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function renderRequests(requests) {
  const container = document.getElementById('friendRequestsList');
  if (!container) return;

  container.innerHTML = '';

  if (!requests || requests.length === 0) {
    container.innerHTML = `
      <div class="text-center py-8 px-3 space-y-2 text-ink-muted">
        <div class="w-10 h-10 rounded-2xl bg-surface-hover mx-auto flex items-center justify-center">
          ${icon('checkCircle', 'w-5 h-5 opacity-60')}
        </div>
        <p class="text-sm font-medium text-ink-secondary">No pending requests</p>
        <p class="text-xs">Incoming friend requests will appear here.</p>
      </div>
    `;
    return;
  }

  requests.forEach((request) => {
    const senderName = request.sender ? request.sender.name : 'Unknown user';
    const senderEmail = request.sender ? request.sender.email : '';
    const avatarTone = getAvatarTone(senderEmail || senderName);

    const card = document.createElement('div');
    card.className = 'p-3 rounded-xl bg-input/60 border border-border-subtle space-y-3';
    card.innerHTML = `
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-10 h-10 rounded-full border font-semibold text-xs flex items-center justify-center shrink-0 ${avatarTone}">
          ${escapeHtml(getInitials(senderName))}
        </div>
        <div class="min-w-0">
          <p class="text-sm font-medium text-ink truncate">${escapeHtml(senderName)}</p>
          <p class="text-xs text-ink-muted truncate">${escapeHtml(senderEmail || 'Wants to connect')}</p>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" data-accept-btn
          class="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-success text-white text-xs font-semibold hover:opacity-90 transition-opacity">
          ${icon('check', 'w-3.5 h-3.5')}
          <span>Accept</span>
        </button>
        <button type="button" data-decline-btn
          class="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-border-subtle bg-surface text-ink-secondary hover:text-danger hover:border-danger/30 hover:bg-danger-soft text-xs font-semibold transition-colors">
          ${icon('x', 'w-3.5 h-3.5')}
          <span>Decline</span>
        </button>
      </div>
    `;

    const acceptBtn = card.querySelector('[data-accept-btn]');
    const declineBtn = card.querySelector('[data-decline-btn]');

    acceptBtn.addEventListener('click', () => {
      void handleAcceptRequest(request._id, acceptBtn, declineBtn);
    });
    declineBtn.addEventListener('click', () => {
      void handleDeclineRequest(request._id, declineBtn, acceptBtn);
    });

    container.appendChild(card);
  });
}

async function handleAcceptRequest(requestId, acceptBtn, declineBtn) {
  setButtonLoading(acceptBtn, true, '...');
  if (declineBtn) declineBtn.disabled = true;

  try {
    await apiRequest(`${FRIENDS_API_URL}/requests/${requestId}/accept`, {
      method: 'PATCH'
    });
    showToast('Friend request accepted!', 'success');
    await loadFriendsView();
  } catch (error) {
    showToast(error.message, 'error');
    setButtonLoading(acceptBtn, false);
    if (declineBtn) declineBtn.disabled = false;
  }
}

async function handleDeclineRequest(requestId, declineBtn, acceptBtn) {
  setButtonLoading(declineBtn, true, '...');
  if (acceptBtn) acceptBtn.disabled = true;

  try {
    await apiRequest(`${FRIENDS_API_URL}/requests/${requestId}/reject`, {
      method: 'PATCH'
    });
    showToast('Friend request declined.', 'info');
    await loadFriendsView();
  } catch (error) {
    showToast(error.message, 'error');
    setButtonLoading(declineBtn, false);
    if (acceptBtn) acceptBtn.disabled = false;
  }
}

async function handleSearchUsers() {
  const input = document.getElementById('userSearchInput');
  const submitBtn = document.getElementById('friendSearchBtn');
  const resultsEl = document.getElementById('searchResults');
  const query = input.value.trim();

  if (!query) {
    lastSearchResults = [];
    resultsEl.innerHTML = '';
    return;
  }

  setButtonLoading(submitBtn, true, '...');
  resultsEl.innerHTML = renderListSkeleton(2);

  try {
    const users = await apiRequest(
      `${FRIENDS_API_URL}/search?q=${encodeURIComponent(query)}`
    );
    lastSearchResults = Array.isArray(users) ? users : [];
    renderSearchResults();
  } catch (error) {
    resultsEl.innerHTML = '';
    showToast(error.message, 'error');
  } finally {
    setButtonLoading(submitBtn, false);
  }
}

function renderSearchResults() {
  const container = document.getElementById('searchResults');
  if (!container) return;
  container.innerHTML = '';

  if (lastSearchResults.length === 0) {
    container.innerHTML =
      '<p class="text-xs text-ink-muted text-center py-4">No users found for that search.</p>';
    return;
  }

  const friendById = new Map(state.friendsList.map((f) => [f._id, f]));

  lastSearchResults.forEach((user) => {
    const existingFriend = friendById.get(user._id);
    const alreadySent = state.sentRequestIds.has(user._id);
    const avatarTone = getAvatarTone(user.email || user.name);

    const card = document.createElement('div');
    card.className =
      'flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-input/60 border border-border-subtle';

    let actionHtml = '';
    if (existingFriend) {
      actionHtml = `
        <button type="button" data-open-friend
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface hover:bg-surface-hover border border-border-subtle text-ink text-xs font-medium transition-colors shrink-0">
          ${icon('userCheck', 'w-3.5 h-3.5 text-success')}
          <span>View</span>
        </button>
      `;
    } else if (alreadySent) {
      actionHtml = `
        <span class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent-soft text-accent text-xs font-medium shrink-0">
          ${icon('check', 'w-3.5 h-3.5')}
          <span>Sent</span>
        </span>
      `;
    } else {
      actionHtml = `
        <button type="button" data-send-request
          class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors shrink-0">
          ${icon('userPlus', 'w-3.5 h-3.5')}
          <span>Add</span>
        </button>
      `;
    }

    card.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-9 h-9 rounded-full border font-semibold text-xs flex items-center justify-center shrink-0 ${avatarTone}">
          ${escapeHtml(getInitials(user.name))}
        </div>
        <div class="min-w-0">
          <p class="text-sm font-medium text-ink truncate">${escapeHtml(user.name)}</p>
          <p class="text-xs text-ink-muted truncate">${escapeHtml(user.email)}</p>
        </div>
      </div>
      ${actionHtml}
    `;

    card.querySelector('[data-open-friend]')?.addEventListener('click', () => {
      switchFriendsSubTab('friends');
      selectFriend(existingFriend);
    });

    const addBtn = card.querySelector('[data-send-request]');
    addBtn?.addEventListener('click', () => {
      void sendFriendRequest(user._id, addBtn);
    });

    container.appendChild(card);
  });
}

async function sendFriendRequest(receiverId, button) {
  setButtonLoading(button, true, '...');
  try {
    await apiRequest(`${FRIENDS_API_URL}/requests`, {
      method: 'POST',
      body: { receiverId }
    });
    state.sentRequestIds.add(receiverId);
    showToast('Friend request sent!', 'success');
    renderSearchResults();
  } catch (error) {
    showToast(error.message, 'error');
    setButtonLoading(button, false);
  }
}

function renderFriendsOverviewCanvas() {
  const container = document.getElementById('friendContentArea');
  if (!container) return;

  if (state.friendsList.length === 0) {
    container.innerHTML = `
      <div class="rounded-2xl bg-surface border border-border-subtle p-10 text-center flex flex-col items-center justify-center min-h-[360px] gap-4">
        <div class="w-14 h-14 rounded-2xl bg-accent-soft text-accent flex items-center justify-center">
          ${icon('users', 'w-7 h-7')}
        </div>
        <div class="space-y-1.5 max-w-sm">
          <h3 class="font-serif text-2xl font-semibold text-ink">Build Your Reading Circle</h3>
          <p class="text-sm text-ink-muted">Add friends to browse their shelves, spot books you have in common, and save recommendations straight to your list.</p>
        </div>
        <button type="button" id="overviewFindFriendsBtn"
          class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-semibold transition-colors">
          ${icon('userPlus', 'w-4 h-4')}
          <span>Find Friends</span>
        </button>
      </div>
    `;
    container.querySelector('#overviewFindFriendsBtn')?.addEventListener('click', () => {
      switchFriendsSubTab('find');
    });
    return;
  }

  container.innerHTML = `
    <div class="rounded-2xl bg-surface border border-border-subtle p-5 sm:p-6 space-y-5">
      <div>
        <h3 class="font-serif text-2xl font-semibold text-ink">Your Reading Circle</h3>
        <p class="text-sm text-ink-muted mt-0.5">Choose a friend to explore their library and compare books.</p>
      </div>
      <div id="friendsOverviewGrid" class="grid grid-cols-1 @[520px]:grid-cols-2 @[840px]:grid-cols-3 gap-3.5"></div>
    </div>
  `;

  const grid = container.querySelector('#friendsOverviewGrid');
  state.friendsList.forEach((friend) => {
    const avatarTone = getAvatarTone(friend.email || friend.name);
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className =
      'text-left p-4 rounded-2xl bg-input/60 hover:bg-surface-hover border border-border-subtle hover:border-border-strong transition-all flex items-center gap-3.5 group';
    tile.innerHTML = `
      <div class="w-12 h-12 rounded-2xl border font-semibold text-sm flex items-center justify-center shrink-0 ${avatarTone}">
        ${escapeHtml(getInitials(friend.name))}
      </div>
      <div class="min-w-0 flex-1">
        <p class="font-semibold text-sm text-ink truncate group-hover:text-accent transition-colors">${escapeHtml(friend.name)}</p>
        <p class="text-xs text-ink-muted truncate mt-0.5">${escapeHtml(friend.email)}</p>
        <span class="inline-flex items-center gap-1 text-[11px] font-medium text-accent mt-2">
          <span>View library</span>
          ${icon('chevronRight', 'w-3.5 h-3.5')}
        </span>
      </div>
    `;
    tile.addEventListener('click', () => selectFriend(friend));
    grid.appendChild(tile);
  });
}

async function loadFriendBooks(friend) {
  const container = document.getElementById('friendContentArea');
  if (!container) return;

  container.innerHTML = `
    <div class="rounded-2xl bg-surface border border-border-subtle p-5 sm:p-6 space-y-5">
      <div class="flex items-center gap-3.5 animate-pulse">
        <div class="w-12 h-12 rounded-2xl bg-surface-hover"></div>
        <div class="space-y-2 flex-1">
          <div class="h-5 w-44 rounded bg-surface-hover"></div>
          <div class="h-3.5 w-32 rounded bg-surface-hover"></div>
        </div>
      </div>
      ${renderBookGridSkeleton(6)}
    </div>
  `;

  try {
    const books = await apiRequest(`${FRIENDS_API_URL}/${friend._id}/books`);
    if (state.selectedFriend?._id !== friend._id) return;
    state.selectedFriendBooks = Array.isArray(books) ? books : [];
    renderFriendBooksView();
  } catch (error) {
    showToast(error.message, 'error');
    state.selectedFriend = null;
    state.isMobileFriendDetailOpen = false;
    updateFriendsResponsiveLayout();
    renderFriendsOverviewCanvas();
  }
}

function getFilteredAndSortedFriendBooks(allBooks, ownBookLookup) {
  const query = state.friendSearchQuery;
  const statusFilter = state.friendStatusFilter;
  const genreFilter = state.friendGenreFilter;

  const filtered = allBooks.filter((book) => {
    if (statusFilter === 'favorites' && !book.isFavorite) {
      return false;
    } else if (
      statusFilter === 'in_common' &&
      !ownBookLookup.has(normalizeBookKey(book.title))
    ) {
      return false;
    } else if (
      statusFilter !== 'all' &&
      statusFilter !== 'favorites' &&
      statusFilter !== 'in_common' &&
      book.status !== statusFilter
    ) {
      return false;
    }

    if (genreFilter !== 'all') {
      const bookGenres = Array.isArray(book.genres) ? book.genres : [];
      const matchesGenre = bookGenres.some(
        (g) => normalizeGenreKey(g) === normalizeGenreKey(genreFilter)
      );
      if (!matchesGenre) return false;
    }

    if (query) {
      const titleMatch = (book.title || '').toLowerCase().includes(query);
      const authorMatch = formatAuthors(book.authors).toLowerCase().includes(query);
      return titleMatch || authorMatch;
    }

    return true;
  });

  if (state.friendSortMode === 'top_rated') {
    return [...filtered].sort((a, b) => (Number(b.rating) || -1) - (Number(a.rating) || -1));
  }

  if (state.friendSortMode === 'recent') {
    return [...filtered].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }

  return filtered;
}

function renderFriendBooksView() {
  const container = document.getElementById('friendContentArea');
  const friend = state.selectedFriend;
  if (!container || !friend) return;

  const allFriendBooks = state.selectedFriendBooks;
  const ownBookLookup = buildOwnBookLookup();
  const inCommonCount = allFriendBooks.filter((book) =>
    ownBookLookup.has(normalizeBookKey(book.title))
  ).length;
  const readCount = allFriendBooks.filter((book) => book.status === 'read').length;
  const ratedBooks = allFriendBooks.filter(
    (book) => typeof book.rating === 'number' && !Number.isNaN(book.rating)
  );
  const avgRating =
    ratedBooks.length > 0
      ? (
          ratedBooks.reduce((sum, book) => sum + Number(book.rating), 0) /
          ratedBooks.length
        ).toFixed(1)
      : '—';

  const avatarTone = getAvatarTone(friend.email || friend.name);
  const friendGenres = collectGenreCounts(allFriendBooks);

  container.innerHTML = '';

  // 1. Friend Profile Hero Card + Mini KPI Strip
  const heroCard = document.createElement('div');
  heroCard.className = 'rounded-2xl bg-surface border border-border-subtle p-4 sm:p-6 space-y-5';
  heroCard.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-3.5 min-w-0">
        <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border font-semibold text-base sm:text-lg flex items-center justify-center shrink-0 ${avatarTone}">
          ${escapeHtml(getInitials(friend.name))}
        </div>
        <div class="min-w-0">
          <h3 class="font-serif text-2xl sm:text-3xl font-semibold text-ink leading-tight truncate">
            ${escapeHtml(friend.name)}'s Library
          </h3>
          <p class="text-xs sm:text-sm text-ink-muted truncate mt-0.5">${escapeHtml(friend.email)}</p>
        </div>
      </div>

      <button type="button" id="unfriendHeaderBtn"
        class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-danger/30 bg-danger-soft text-danger hover:bg-danger hover:text-white text-xs font-semibold transition-colors shrink-0">
        ${icon('userMinus', 'w-3.5 h-3.5')}
        <span>Unfriend</span>
      </button>
    </div>

    <div class="grid grid-cols-2 @[560px]:grid-cols-4 gap-2.5 sm:gap-3">
      <div class="px-3.5 py-2.5 rounded-xl bg-input/70 border border-border-subtle">
        <p class="text-[11px] text-ink-muted">Total Books</p>
        <p class="text-lg font-semibold text-ink mt-0.5">${allFriendBooks.length}</p>
      </div>
      <div class="px-3.5 py-2.5 rounded-xl bg-input/70 border border-border-subtle">
        <p class="text-[11px] text-ink-muted">Books Read</p>
        <p class="text-lg font-semibold text-success mt-0.5">${readCount}</p>
      </div>
      <div class="px-3.5 py-2.5 rounded-xl bg-input/70 border border-border-subtle">
        <p class="text-[11px] text-ink-muted">Avg. Rating</p>
        <p class="text-lg font-semibold text-amber-400 mt-0.5">${avgRating === '—' ? '—' : `${avgRating}/10`}</p>
      </div>
      <button type="button" id="kpiInCommonBtn"
        class="text-left px-3.5 py-2.5 rounded-xl border transition-colors ${
          state.friendStatusFilter === 'in_common'
            ? 'bg-accent-soft border-accent/40'
            : 'bg-input/70 border-border-subtle hover:bg-surface-hover'
        }">
        <p class="text-[11px] text-ink-muted flex items-center gap-1">
          ${icon('sparkles', 'w-3 h-3 text-accent')}
          <span>In Common</span>
        </p>
        <p class="text-lg font-semibold text-accent mt-0.5">${inCommonCount}</p>
      </button>
    </div>
  `;

  heroCard.querySelector('#unfriendHeaderBtn').addEventListener('click', () => {
    void handleUnfriendUser(friend);
  });

  heroCard.querySelector('#kpiInCommonBtn').addEventListener('click', () => {
    if (inCommonCount === 0) {
      showToast('No shared books found yet.', 'info');
      return;
    }
    state.friendStatusFilter =
      state.friendStatusFilter === 'in_common' ? 'all' : 'in_common';
    renderFriendBooksView();
  });

  container.appendChild(heroCard);

  if (allFriendBooks.length === 0) {
    const empty = document.createElement('div');
    empty.className =
      'rounded-2xl bg-surface border border-border-subtle py-16 px-4 text-center text-sm text-ink-muted';
    empty.textContent = `${friend.name} has not added any books yet.`;
    container.appendChild(empty);
    return;
  }

  // 2. Exploration Toolbar (Search + Genre + Sort + Status/Favorites/In Common Pills)
  const toolbar = document.createElement('div');
  toolbar.className = 'rounded-2xl bg-surface border border-border-subtle p-3.5 space-y-3';
  toolbar.innerHTML = `
    <div class="flex flex-col @[640px]:flex-row gap-2.5">
      <div class="relative flex-1 min-w-0">
        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none">
          ${icon('search', 'w-4 h-4')}
        </span>
        <input type="search" id="friendBooksSearchInput" value="${escapeHtml(state.friendSearchQuery)}"
          placeholder="Search ${escapeHtml(friend.name)}'s books..."
          class="w-full pl-9 pr-3 py-2 rounded-xl bg-input border border-border-subtle text-base sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent">
      </div>

      <div class="grid grid-cols-2 @[640px]:flex gap-2 shrink-0">
        <select id="friendGenreSelect" aria-label="Filter by genre"
          class="px-3 py-2 rounded-xl bg-input border border-border-subtle text-base sm:text-xs text-ink focus:outline-none focus:border-accent min-w-0">
          <option value="all">All Genres</option>
          ${friendGenres
            .map(
              (item) =>
                `<option value="${escapeHtml(item.name)}" ${
                  state.friendGenreFilter === item.name ? 'selected' : ''
                }>${escapeHtml(item.name)} (${item.count})</option>`
            )
            .join('')}
        </select>

        <select id="friendSortSelect" aria-label="Sort books"
          class="px-3 py-2 rounded-xl bg-input border border-border-subtle text-base sm:text-xs text-ink focus:outline-none focus:border-accent min-w-0">
          <option value="by_year" ${state.friendSortMode === 'by_year' ? 'selected' : ''}>Group by Year</option>
          <option value="top_rated" ${state.friendSortMode === 'top_rated' ? 'selected' : ''}>Top Rated</option>
          <option value="recent" ${state.friendSortMode === 'recent' ? 'selected' : ''}>Recently Added</option>
        </select>
      </div>
    </div>

    <div id="friendStatusFilterBar" class="flex items-center gap-1.5 overflow-x-auto no-scrollbar"></div>
  `;

  const searchInput = toolbar.querySelector('#friendBooksSearchInput');
  searchInput.addEventListener(
    'input',
    debounce((event) => {
      state.friendSearchQuery = event.target.value.trim().toLowerCase();
      renderFriendBooksGridSection(container, allFriendBooks, ownBookLookup);
    }, 140)
  );

  toolbar.querySelector('#friendGenreSelect').addEventListener('change', (event) => {
    state.friendGenreFilter = event.target.value;
    renderFriendBooksGridSection(container, allFriendBooks, ownBookLookup);
  });

  toolbar.querySelector('#friendSortSelect').addEventListener('change', (event) => {
    state.friendSortMode = event.target.value;
    renderFriendBooksGridSection(container, allFriendBooks, ownBookLookup);
  });

  const statusBar = toolbar.querySelector('#friendStatusFilterBar');
  const filterOptions = [
    { key: 'all', label: 'All' },
    { key: 'reading', label: 'Reading' },
    { key: 'read', label: 'Read' },
    { key: 'want_to_read', label: 'Want to Read' },
    { key: 'abandoned', label: 'Abandoned' },
    { key: 'favorites', label: 'Favorites' },
    ...(inCommonCount > 0
      ? [{ key: 'in_common', label: `In Common (${inCommonCount})` }]
      : [])
  ];

  filterOptions.forEach(({ key, label }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = state.friendStatusFilter === key;
    btn.className = `px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
      isActive
        ? 'bg-accent text-white'
        : 'bg-input text-ink-secondary hover:text-ink hover:bg-surface-hover'
    }`;
    btn.textContent = label;
    btn.addEventListener('click', () => {
      state.friendStatusFilter = key;
      renderFriendBooksView();
    });
    statusBar.appendChild(btn);
  });

  container.appendChild(toolbar);

  // 3. Books Container
  const booksHost = document.createElement('div');
  booksHost.id = 'friendBooksResultsHost';
  booksHost.className = 'space-y-5';
  container.appendChild(booksHost);

  renderFriendBooksGridSection(container, allFriendBooks, ownBookLookup);
}

function renderFriendBooksGridSection(parentContainer, allFriendBooks, ownBookLookup) {
  const host = parentContainer.querySelector('#friendBooksResultsHost');
  if (!host) return;

  const friend = state.selectedFriend;
  const filteredBooks = getFilteredAndSortedFriendBooks(allFriendBooks, ownBookLookup);
  host.innerHTML = '';

  if (filteredBooks.length === 0) {
    host.innerHTML = `
      <div class="rounded-2xl bg-surface border border-border-subtle py-14 px-4 text-center space-y-3 text-ink-muted">
        ${icon('search', 'w-8 h-8 mx-auto opacity-40')}
        <p class="text-sm font-medium text-ink-secondary">No books match these filters</p>
        <button type="button" id="resetFriendFiltersBtn"
          class="px-3.5 py-1.5 rounded-lg bg-surface-hover text-xs font-medium text-ink hover:bg-border-subtle transition-colors">
          Reset filters
        </button>
      </div>
    `;
    host.querySelector('#resetFriendFiltersBtn')?.addEventListener('click', () => {
      state.friendSearchQuery = '';
      state.friendStatusFilter = 'all';
      state.friendGenreFilter = 'all';
      renderFriendBooksView();
    });
    return;
  }

  const createCardForFriendBook = (book) => {
    const matchingOwnBook = ownBookLookup.get(normalizeBookKey(book.title)) || null;
    return createBookCard(book, {
      readOnly: true,
      inCommon: Boolean(matchingOwnBook),
      onOpenDetails: (selectedBook) =>
        callbacks.onOpenDetails?.(selectedBook, {
          readOnly: true,
          matchingOwnBook,
          onSaveToLibrary: callbacks.onSaveToLibrary
        })
    });
  };

  const gridClass =
    'grid grid-cols-2 @[520px]:grid-cols-3 @[760px]:grid-cols-4 @[1020px]:grid-cols-5 gap-3 sm:gap-4';

  if (state.friendSortMode !== 'by_year') {
    const flatCard = document.createElement('div');
    flatCard.className = 'rounded-2xl bg-surface border border-border-subtle p-4 sm:p-5';
    const grid = document.createElement('div');
    grid.className = gridClass;
    filteredBooks.forEach((book) => grid.appendChild(createCardForFriendBook(book)));
    flatCard.appendChild(grid);
    host.appendChild(flatCard);
    return;
  }

  const booksByYear = filteredBooks.reduce((acc, book) => {
    const year = String(book.readingYear || 'Unknown');
    if (!acc[year]) acc[year] = [];
    acc[year].push(book);
    return acc;
  }, {});

  const sortedYears = Object.keys(booksByYear).sort((a, b) => Number(b) - Number(a));
  const isFiltering =
    Boolean(state.friendSearchQuery) ||
    state.friendStatusFilter !== 'all' ||
    state.friendGenreFilter !== 'all';

  sortedYears.forEach((year) => {
    const collapseKey = `friend-${friend._id}-${year}`;
    const isCollapsed = !isFiltering && state.collapsedYears.has(collapseKey);

    const section = document.createElement('div');
    section.className = 'rounded-2xl bg-surface border border-border-subtle p-4 sm:p-5';

    const yearBtn = document.createElement('button');
    yearBtn.type = 'button';
    yearBtn.className = `w-full flex items-center justify-between text-left group ${
      isCollapsed ? '' : 'pb-3.5 mb-4 border-b border-border-subtle'
    }`;
    yearBtn.innerHTML = `
      <span class="flex items-center gap-2">
        <span class="text-ink-muted group-hover:text-ink transition-transform duration-200 ${
          isCollapsed ? '-rotate-90' : ''
        }">
          ${icon('chevronDown', 'w-4 h-4')}
        </span>
        <h4 class="font-serif text-xl font-semibold text-ink">${escapeHtml(year)}</h4>
        <span class="px-2 py-0.5 rounded-full text-xs bg-surface-hover text-ink-muted">
          ${booksByYear[year].length} ${booksByYear[year].length === 1 ? 'book' : 'books'}
        </span>
      </span>
    `;
    yearBtn.addEventListener('click', () => {
      if (state.collapsedYears.has(collapseKey)) {
        state.collapsedYears.delete(collapseKey);
      } else {
        state.collapsedYears.add(collapseKey);
      }
      renderFriendBooksGridSection(parentContainer, allFriendBooks, ownBookLookup);
    });
    section.appendChild(yearBtn);

    if (!isCollapsed) {
      const grid = document.createElement('div');
      grid.className = gridClass;
      booksByYear[year].forEach((book) => grid.appendChild(createCardForFriendBook(book)));
      section.appendChild(grid);
    }

    host.appendChild(section);
  });
}

async function handleUnfriendUser(friend) {
  const confirmed = await confirmDialog({
    title: 'Remove Friend',
    message: `Are you sure you want to remove ${friend.name} from your friends?`,
    confirmLabel: 'Remove',
    destructive: true
  });

  if (!confirmed) return;

  try {
    await apiRequest(`${FRIENDS_API_URL}/${friend._id}`, {
      method: 'DELETE'
    });

    showToast(`${friend.name} removed from friends.`, 'success');
    if (state.selectedFriend?._id === friend._id) {
      state.selectedFriend = null;
      state.selectedFriendBooks = [];
      state.isMobileFriendDetailOpen = false;
    }
    await loadFriendsView();
  } catch (error) {
    showToast(error.message, 'error');
  }
}
