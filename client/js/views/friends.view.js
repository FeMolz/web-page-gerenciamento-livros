import { FRIENDS_API_URL, apiRequest } from '../api.js';
import { createBookCard } from '../components/book-card.js';
import { state } from '../state.js';
import { confirmDialog } from '../ui/modal.js';
import { renderBookGridSkeleton, renderListSkeleton } from '../ui/skeleton.js';
import { showToast } from '../ui/toast.js';
import { escapeHtml, setButtonLoading } from '../utils/dom.js';
import { icon } from '../utils/icons.js';

let callbacks = {};

function getInitials(name) {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function initFriendsView(options) {
  callbacks = options;

  const searchIcon = document.getElementById('friendSearchIcon');
  if (searchIcon) searchIcon.innerHTML = icon('search', 'w-4 h-4');

  const placeholderIcon = document.getElementById('friendPlaceholderIcon');
  if (placeholderIcon) placeholderIcon.innerHTML = icon('users', 'w-11 h-11 opacity-35');

  const form = document.getElementById('friendSearchForm');
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await handleSearchUsers();
  });
}

export async function refreshPendingRequestsBadge() {
  try {
    const requests = await apiRequest(`${FRIENDS_API_URL}/requests`);
    state.pendingRequestsCount = Array.isArray(requests) ? requests.length : 0;
    updateRequestsBadgeUI();
    return requests;
  } catch {
    return [];
  }
}

function updateRequestsBadgeUI() {
  const navBadge = document.getElementById('navFriendRequestsBadge');
  if (!navBadge) return;
  if (state.pendingRequestsCount > 0) {
    navBadge.textContent = String(state.pendingRequestsCount);
    navBadge.classList.remove('hidden');
  } else {
    navBadge.classList.add('hidden');
  }
}

export async function loadFriendsView() {
  const friendsListEl = document.getElementById('friendsList');
  if (friendsListEl && !friendsListEl.hasChildNodes()) {
    friendsListEl.innerHTML = renderListSkeleton(3);
  }

  const [requests] = await Promise.all([
    refreshPendingRequestsBadge(),
    fetchFriends()
  ]);
  renderRequests(requests);
}

async function handleSearchUsers() {
  const input = document.getElementById('userSearchInput');
  const submitBtn = document.getElementById('friendSearchBtn');
  const resultsEl = document.getElementById('searchResults');
  const query = input.value.trim();

  if (!query) {
    resultsEl.innerHTML = '';
    return;
  }

  setButtonLoading(submitBtn, true, '...');
  resultsEl.innerHTML = renderListSkeleton(2);

  try {
    const users = await apiRequest(
      `${FRIENDS_API_URL}/search?q=${encodeURIComponent(query)}`
    );
    renderSearchResults(users);
  } catch (error) {
    resultsEl.innerHTML = '';
    showToast(error.message, 'error');
  } finally {
    setButtonLoading(submitBtn, false);
  }
}

function renderSearchResults(users) {
  const container = document.getElementById('searchResults');
  container.innerHTML = '';

  if (users.length === 0) {
    container.innerHTML =
      '<p class="text-xs text-ink-muted px-1 py-2">No users found for that search.</p>';
    return;
  }

  users.forEach((user) => {
    const card = document.createElement('div');
    card.className =
      'flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-input border border-border-subtle';
    card.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-8 h-8 rounded-full bg-accent-soft text-accent flex items-center justify-center text-xs font-semibold shrink-0">
          ${escapeHtml(getInitials(user.name))}
        </div>
        <div class="min-w-0">
          <p class="text-sm font-medium text-ink truncate">${escapeHtml(user.name)}</p>
          <p class="text-xs text-ink-muted truncate">${escapeHtml(user.email)}</p>
        </div>
      </div>
      <button type="button" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium transition-colors shrink-0">
        ${icon('userPlus', 'w-3.5 h-3.5')}
        <span>Add</span>
      </button>
    `;

    const addBtn = card.querySelector('button');
    addBtn.addEventListener('click', () => {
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
    showToast('Friend request sent!', 'success');
    document.getElementById('userSearchInput').value = '';
    document.getElementById('searchResults').innerHTML = '';
  } catch (error) {
    showToast(error.message, 'error');
    setButtonLoading(button, false);
  }
}

function renderRequests(requests) {
  const section = document.getElementById('friendRequestsSection');
  const container = document.getElementById('friendRequestsList');
  const countEl = document.getElementById('friendRequestsCount');

  container.innerHTML = '';

  if (!requests || requests.length === 0) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  if (countEl) countEl.textContent = String(requests.length);

  requests.forEach((request) => {
    const senderName = request.sender ? request.sender.name : 'Unknown user';
    const card = document.createElement('div');
    card.className =
      'flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-accent-soft/50 border border-accent/25';
    card.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center text-xs font-semibold shrink-0">
          ${escapeHtml(getInitials(senderName))}
        </div>
        <div class="min-w-0">
          <p class="text-sm font-medium text-ink truncate">${escapeHtml(senderName)}</p>
          <p class="text-[11px] text-ink-muted">wants to be friends</p>
        </div>
      </div>
      <button type="button" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-success text-white text-xs font-medium hover:opacity-90 transition-opacity shrink-0">
        ${icon('check', 'w-3.5 h-3.5')}
        <span>Accept</span>
      </button>
    `;

    const acceptBtn = card.querySelector('button');
    acceptBtn.addEventListener('click', () => {
      void acceptRequest(request._id, acceptBtn);
    });
    container.appendChild(card);
  });
}

async function acceptRequest(requestId, button) {
  setButtonLoading(button, true, '...');
  try {
    await apiRequest(`${FRIENDS_API_URL}/requests/${requestId}/accept`, {
      method: 'PATCH'
    });
    showToast('Friend request accepted!', 'success');
    await loadFriendsView();
  } catch (error) {
    showToast(error.message, 'error');
    setButtonLoading(button, false);
  }
}

async function fetchFriends() {
  try {
    const friends = await apiRequest(FRIENDS_API_URL);
    renderFriendsList(friends);
  } catch (error) {
    showToast(`Failed to load friends: ${error.message}`, 'error');
  }
}

function renderFriendsList(friends) {
  const container = document.getElementById('friendsList');
  container.innerHTML = '';

  if (friends.length === 0) {
    container.innerHTML =
      '<p class="text-xs text-ink-muted py-3">You have no friends yet. Search by name above to connect.</p>';
    return;
  }

  friends.forEach((friend) => {
    const isActive = state.selectedFriend?._id === friend._id;
    const card = document.createElement('div');
    card.className = `friend-list-card flex items-center justify-between gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
      isActive
        ? 'bg-accent-soft border-accent/40'
        : 'bg-input/60 border-border-subtle hover:bg-surface-hover'
    }`;

    card.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-9 h-9 rounded-full bg-surface-hover border border-border-subtle text-ink font-semibold text-xs flex items-center justify-center shrink-0">
          ${escapeHtml(getInitials(friend.name))}
        </div>
        <div class="min-w-0">
          <p class="text-sm font-medium text-ink truncate">${escapeHtml(friend.name)}</p>
          <p class="text-xs text-ink-muted truncate">${escapeHtml(friend.email)}</p>
        </div>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        <button type="button" data-unfriend-btn aria-label="Remove ${escapeHtml(friend.name)}" title="Unfriend"
          class="p-1.5 rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors">
          ${icon('userMinus', 'w-4 h-4')}
        </button>
        <span class="text-ink-muted">${icon('chevronRight', 'w-4 h-4')}</span>
      </div>
    `;

    card.addEventListener('click', () => {
      state.selectedFriend = friend;
      state.friendStatusFilter = 'all';
      renderFriendsList(friends);
      void loadFriendBooks(friend);
    });

    card.querySelector('[data-unfriend-btn]').addEventListener('click', (event) => {
      event.stopPropagation();
      void handleUnfriendUser(friend);
    });

    container.appendChild(card);
  });
}

async function loadFriendBooks(friend) {
  const container = document.getElementById('friendContentArea');
  container.innerHTML = `
    <div class="space-y-4">
      <div class="h-7 w-48 rounded bg-surface-hover animate-pulse"></div>
      ${renderBookGridSkeleton(4)}
    </div>
  `;

  try {
    state.selectedFriendBooks = await apiRequest(`${FRIENDS_API_URL}/${friend._id}/books`);
    renderFriendBooksView();
  } catch (error) {
    showToast(error.message, 'error');
    renderFriendEmptyPlaceholder();
  }
}

function renderFriendBooksView() {
  const container = document.getElementById('friendContentArea');
  const friend = state.selectedFriend;
  if (!container || !friend) return;

  const allFriendBooks = state.selectedFriendBooks;
  const filteredBooks =
    state.friendStatusFilter === 'all'
      ? allFriendBooks
      : allFriendBooks.filter((book) => book.status === state.friendStatusFilter);

  container.innerHTML = '';

  const header = document.createElement('div');
  header.className =
    'flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-border-subtle';
  header.innerHTML = `
    <div>
      <h3 class="font-serif text-2xl font-semibold text-ink">${escapeHtml(friend.name)}'s Library</h3>
      <p class="text-xs text-ink-muted mt-0.5">${allFriendBooks.length} ${allFriendBooks.length === 1 ? 'book' : 'books'}</p>
    </div>
    <button type="button" id="unfriendHeaderBtn"
      class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-danger/30 bg-danger-soft text-danger hover:bg-danger hover:text-white text-xs font-medium transition-colors">
      ${icon('userMinus', 'w-3.5 h-3.5')}
      <span>Unfriend</span>
    </button>
  `;
  header.querySelector('#unfriendHeaderBtn').addEventListener('click', () => {
    void handleUnfriendUser(friend);
  });
  container.appendChild(header);

  if (allFriendBooks.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'py-16 text-center text-sm text-ink-muted';
    empty.textContent = 'This friend has not added any books yet.';
    container.appendChild(empty);
    return;
  }

  // Status filter pills for friend library
  const filterRow = document.createElement('div');
  filterRow.className = 'flex items-center gap-1.5 overflow-x-auto pb-4';
  const filters = [
    { key: 'all', label: 'All' },
    { key: 'reading', label: 'Reading' },
    { key: 'read', label: 'Read' },
    { key: 'want_to_read', label: 'Want to Read' },
    { key: 'abandoned', label: 'Abandoned' }
  ];

  filters.forEach(({ key, label }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isActive = state.friendStatusFilter === key;
    btn.className = `px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
      isActive
        ? 'bg-accent text-white'
        : 'bg-input text-ink-secondary hover:text-ink hover:bg-surface-hover'
    }`;
    btn.textContent = label;
    btn.addEventListener('click', () => {
      state.friendStatusFilter = key;
      renderFriendBooksView();
    });
    filterRow.appendChild(btn);
  });
  container.appendChild(filterRow);

  if (filteredBooks.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'py-12 text-center text-sm text-ink-muted';
    empty.textContent = 'No books with this status.';
    container.appendChild(empty);
    return;
  }

  const booksByYear = filteredBooks.reduce((acc, book) => {
    const year = String(book.readingYear || 'Unknown');
    if (!acc[year]) acc[year] = [];
    acc[year].push(book);
    return acc;
  }, {});

  const sortedYears = Object.keys(booksByYear).sort((a, b) => Number(b) - Number(a));
  const yearsStack = document.createElement('div');
  yearsStack.className = 'space-y-6';

  sortedYears.forEach((year) => {
    const collapseKey = `friend-${friend._id}-${year}`;
    const isCollapsed = state.collapsedYears.has(collapseKey);

    const block = document.createElement('div');
    block.className = 'space-y-3';

    const yearBtn = document.createElement('button');
    yearBtn.type = 'button';
    yearBtn.className = 'flex items-center gap-2 text-left group';
    yearBtn.innerHTML = `
      <span class="text-ink-muted group-hover:text-ink transition-transform duration-200 ${
        isCollapsed ? '-rotate-90' : ''
      }">
        ${icon('chevronDown', 'w-4 h-4')}
      </span>
      <h4 class="font-serif text-lg font-semibold text-ink">${escapeHtml(year)}</h4>
      <span class="text-xs text-ink-muted">(${booksByYear[year].length})</span>
    `;
    yearBtn.addEventListener('click', () => {
      if (state.collapsedYears.has(collapseKey)) {
        state.collapsedYears.delete(collapseKey);
      } else {
        state.collapsedYears.add(collapseKey);
      }
      renderFriendBooksView();
    });
    block.appendChild(yearBtn);

    if (!isCollapsed) {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4';
      booksByYear[year].forEach((book) => {
        grid.appendChild(
          createBookCard(book, {
            readOnly: true,
            onOpenDetails: (selectedBook) =>
              callbacks.onOpenDetails?.(selectedBook, { readOnly: true })
          })
        );
      });
      block.appendChild(grid);
    }

    yearsStack.appendChild(block);
  });

  container.appendChild(yearsStack);
}

function renderFriendEmptyPlaceholder() {
  const container = document.getElementById('friendContentArea');
  if (!container) return;
  container.innerHTML = `
    <div class="h-full min-h-[320px] flex flex-col items-center justify-center text-center text-ink-muted gap-3">
      ${icon('users', 'w-11 h-11 opacity-35')}
      <p class="text-sm">Select a friend from the list to view their books.</p>
    </div>
  `;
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
      renderFriendEmptyPlaceholder();
    }
    await loadFriendsView();
  } catch (error) {
    showToast(error.message, 'error');
  }
}
