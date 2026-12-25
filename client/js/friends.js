// Friends view logic

async function loadFriendsView() {
  await Promise.all([fetchFriendRequests(), fetchFriends()]);
}

async function searchUsers() {
  const query = document.getElementById('userSearchInput').value.trim();
  if (!query) return;

  try {
    const users = await apiRequest(
      `${FRIENDS_API_URL}/search?q=${encodeURIComponent(query)}`
    );
    renderSearchResults(users);
  } catch (error) {
    console.error('Error searching users:', error);
    alert(`Error: ${error.message}`);
  }
}

function renderSearchResults(users) {
  const container = document.getElementById('searchResults');
  container.innerHTML = '';

  if (users.length === 0) {
    container.innerHTML =
      '<p style="color:var(--text-muted); font-size: 0.9rem;">No users found.</p>';
    return;
  }

  users.forEach((user) => {
    const card = document.createElement('div');
    card.classList.add('user-card');
    card.innerHTML = `
      <div class="card-info">
        <h5>${escapeHtml(user.name)}</h5>
        <span>${escapeHtml(user.email)}</span>
      </div>
      <button class="btn-small" type="button">Add</button>
    `;
    card.querySelector('button').addEventListener('click', () => {
      sendFriendRequest(user._id);
    });
    container.appendChild(card);
  });
}

async function sendFriendRequest(userId) {
  try {
    await apiRequest(`${FRIENDS_API_URL}/requests`, {
      method: 'POST',
      body: { receiverId: userId }
    });

    alert('Request sent!');
    document.getElementById('userSearchInput').value = '';
    document.getElementById('searchResults').innerHTML = '';
  } catch (error) {
    console.error('Error sending friend request:', error);
    alert(`Error: ${error.message}`);
  }
}

async function fetchFriendRequests() {
  try {
    const requests = await apiRequest(`${FRIENDS_API_URL}/requests`);
    renderRequests(requests);
  } catch (error) {
    console.error('Error fetching requests:', error);
  }
}

function renderRequests(requests) {
  const container = document.getElementById('friendRequestsList');
  const section = document.getElementById('friendRequestsSection');

  container.innerHTML = '';

  if (requests.length === 0) {
    section.style.display = 'none';
    return;
  }

  section.style.display = 'block';

  requests.forEach((request) => {
    const senderName = request.sender ? request.sender.name : 'Unknown user';
    const card = document.createElement('div');
    card.classList.add('request-card');
    card.innerHTML = `
      <div class="card-info">
        <h5>${escapeHtml(senderName)}</h5>
        <span>wants to be friends</span>
      </div>
      <button class="btn-small" type="button">Accept</button>
    `;
    card.querySelector('button').addEventListener('click', () => {
      acceptRequest(request._id);
    });
    container.appendChild(card);
  });
}

async function acceptRequest(requestId) {
  try {
    await apiRequest(`${FRIENDS_API_URL}/requests/${requestId}/accept`, {
      method: 'PATCH'
    });
    await loadFriendsView();
  } catch (error) {
    console.error('Error accepting request:', error);
    alert(`Error: ${error.message}`);
  }
}

async function fetchFriends() {
  try {
    const friends = await apiRequest(FRIENDS_API_URL);
    renderFriendsList(friends);
  } catch (error) {
    console.error('Error fetching friends:', error);
  }
}

function renderFriendsList(friends) {
  const container = document.getElementById('friendsList');
  container.innerHTML = '';

  if (friends.length === 0) {
    container.innerHTML =
      '<p style="color:var(--text-muted); font-size: 0.9rem;">You have no friends yet.</p>';
    return;
  }

  friends.forEach((friend) => {
    const card = document.createElement('div');
    card.classList.add('friend-card');
    card.innerHTML = `
      <div class="card-info">
        <h5>${escapeHtml(friend.name)}</h5>
        <span>${escapeHtml(friend.email)}</span>
      </div>
      <div style="display: flex; gap: 10px; align-items: center;">
        <i class="bi bi-person-dash unfriend-icon" style="color: var(--danger); opacity: 0.7; cursor: pointer;" title="Unfriend"></i>
        <i class="bi bi-chevron-right" style="color: var(--text-muted);"></i>
      </div>
    `;

    card.addEventListener('click', () => {
      document.querySelectorAll('.friend-card').forEach((item) => {
        item.classList.remove('active');
      });
      card.classList.add('active');
      loadFriendBooks(friend);
    });

    card.querySelector('.unfriend-icon').addEventListener('click', (event) => {
      event.stopPropagation();
      unfriendUser(friend._id, friend.name);
    });

    container.appendChild(card);
  });
}

async function loadFriendBooks(friend) {
  try {
    const books = await apiRequest(`${FRIENDS_API_URL}/${friend._id}/books`);
    renderFriendBooks(friend, books);
  } catch (error) {
    console.error('Error loading friend books:', error);
    alert(`Error: ${error.message}`);
  }
}

function renderFriendBooks(friend, books) {
  const container = document.getElementById('friendContentArea');
  container.innerHTML = '';

  const header = document.createElement('div');
  header.classList.add('main-header');
  header.innerHTML = `<h2 class="section-title">${escapeHtml(friend.name)}'s Books</h2>`;
  container.appendChild(header);

  const unfriendWrapper = document.createElement('div');
  unfriendWrapper.style.marginBottom = '20px';
  const unfriendButton = document.createElement('button');
  unfriendButton.type = 'button';
  unfriendButton.style.cssText =
    'background: rgba(255, 118, 117, 0.1); color: var(--danger); border: 1px solid var(--danger); padding: 8px 16px; border-radius: 8px; cursor: pointer;';
  unfriendButton.innerHTML = '<i class="bi bi-person-dash"></i> Unfriend';
  unfriendButton.addEventListener('click', () => {
    unfriendUser(friend._id, friend.name);
  });
  unfriendWrapper.appendChild(unfriendButton);
  container.appendChild(unfriendWrapper);

  if (books.length === 0) {
    const emptyMessage = document.createElement('p');
    emptyMessage.classList.add('no-books-msg');
    emptyMessage.textContent = 'This friend has no public books.';
    container.appendChild(emptyMessage);
    return;
  }

  const booksByYear = books.reduce((acc, book) => {
    const year = book.readingYear || 'Unknown';
    if (!acc[year]) acc[year] = [];
    acc[year].push(book);
    return acc;
  }, {});

  const sortedYears = Object.keys(booksByYear).sort((a, b) => Number(b) - Number(a));

  sortedYears.forEach((year) => {
    const isCollapsed = collapsedYears.has(`friend-${year}`);
    const yearSection = document.createElement('div');
    yearSection.classList.add('year-section');
    if (isCollapsed) yearSection.classList.add('collapsed');
    yearSection.setAttribute('data-year', year);

    const yearHeader = document.createElement('div');
    yearHeader.classList.add('year-header');
    yearHeader.innerHTML = `
      <h3>${escapeHtml(year)} <span style="font-size: 0.8em; opacity: 0.6; margin-left: 10px;">(${booksByYear[year].length} books)</span></h3>
      <button class="btn-minimize ${isCollapsed ? 'collapsed' : ''}" type="button">
        <i class="bi bi-chevron-up"></i>
      </button>
    `;

    const booksGrid = document.createElement('div');
    booksGrid.classList.add('books-grid');
    if (isCollapsed) booksGrid.style.display = 'none';

    yearHeader.querySelector('.btn-minimize').addEventListener('click', function () {
      toggleFriendYearCollapse(year, this);
    });

    booksByYear[year].forEach((book) => {
      booksGrid.appendChild(createReadOnlyBookCard(book));
    });

    yearSection.appendChild(yearHeader);
    yearSection.appendChild(booksGrid);
    container.appendChild(yearSection);
  });
}

function toggleFriendYearCollapse(year, button) {
  const key = `friend-${year}`;
  if (collapsedYears.has(key)) {
    collapsedYears.delete(key);
  } else {
    collapsedYears.add(key);
  }

  const section = button.closest('.year-section');
  section.classList.toggle('collapsed');
  button.classList.toggle('collapsed');

  const grid = section.querySelector('.books-grid');
  if (grid) {
    grid.style.display = section.classList.contains('collapsed') ? 'none' : 'grid';
  }
}

window.unfriendUser = async (friendId, friendName) => {
  if (!confirm(`Are you sure you want to remove ${friendName} from your friends?`)) {
    return;
  }

  try {
    await apiRequest(`${FRIENDS_API_URL}/${friendId}`, {
      method: 'DELETE'
    });

    alert(`${friendName} removed.`);
    await loadFriendsView();
    document.getElementById('friendContentArea').innerHTML = `
      <div class="placeholder-message">
        <i class="bi bi-people" style="font-size: 3rem; opacity: 0.5;"></i>
        <p>Select a friend to view their books</p>
      </div>
    `;
  } catch (error) {
    console.error('Error removing friend:', error);
    alert(`Error: ${error.message}`);
  }
};

function createReadOnlyBookCard(book) {
  const card = document.createElement('div');
  card.classList.add('book-card');
  const statusMeta = getStatusMeta(book.status);
  const coverImg = book.coverUrl
    ? `<img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)}">`
    : '<div class="no-cover"><i class="bi bi-book"></i><br>No Cover</div>';

  const authorsText = Array.isArray(book.authors)
    ? book.authors.join(', ')
    : book.authors || '';

  card.innerHTML = `
    <div class="card-cover">
      ${coverImg}
      <div class="card-overlay">
        <span class="rating-badge"><i class="bi bi-star-fill"></i> ${book.rating ?? '-'}</span>
      </div>
    </div>
    <div class="book-info">
      <h4>${escapeHtml(book.title)}</h4>
      <p>${escapeHtml(authorsText)}</p>
      <div class="status-dot ${statusMeta.cssClass}"></div>
    </div>
  `;

  card.addEventListener('click', () => openReadOnlyDetails(book));
  return card;
}

function openReadOnlyDetails(book) {
  const detailsContainer = document.getElementById('bookDetails');
  const statusMeta = getStatusMeta(book.status);
  const coverImg = book.coverUrl
    ? `<img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)}" class="detail-cover">`
    : '<div class="no-cover-detail"><i class="bi bi-book"></i></div>';
  const authorsText = Array.isArray(book.authors)
    ? book.authors.join(', ')
    : book.authors || '';

  detailsContainer.innerHTML = `
    <div class="detail-layout">
      <div class="detail-image">
        ${coverImg}
      </div>
      <div class="detail-info">
        <h3>${escapeHtml(book.title)}</h3>
        <p><strong>Author:</strong> ${escapeHtml(authorsText)}</p>
        <div class="rating-display" style="margin-top: 20px;">
          <strong>Rating:</strong> <span class="stars">${renderStars(book.rating)}</span> (${book.rating ?? '-'}/10)
        </div>
        <div class="status-badge ${statusMeta.cssClass}">${escapeHtml(statusMeta.label)}</div>
        <div class="synopsis">
          <h4>Synopsis</h4>
          <p>${escapeHtml(book.synopsis || 'No synopsis available.')}</p>
        </div>
      </div>
    </div>
  `;

  document.getElementById('detailsModal').style.display = 'block';
}
