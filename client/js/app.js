let allBooks = [];
const currentGenreFilters = new Set();
const collapsedYears = new Set();
let pendingConfirmationCallback = null;

document.addEventListener('DOMContentLoaded', () => {
  checkAuth();
  setupNavigation();

  document.getElementById('registerForm').addEventListener('submit', handleBookFormSubmit);
  document.getElementById('userLoginForm').addEventListener('submit', handleLogin);
  document.getElementById('userRegisterForm').addEventListener('submit', handleRegisterUser);
  document.getElementById('forgotForm').addEventListener('submit', handleForgotPassword);
  document.getElementById('resetForm').addEventListener('submit', handleResetPassword);

  const addYearForm = document.getElementById('addYearForm');
  if (addYearForm) {
    addYearForm.addEventListener('submit', handleAddYearSubmit);
  }

  const editYearForm = document.getElementById('editYearForm');
  if (editYearForm) {
    editYearForm.addEventListener('submit', handleEditYearSubmit);
  }

  document.getElementById('confirmBtn').addEventListener('click', async () => {
    if (pendingConfirmationCallback) {
      await pendingConfirmationCallback();
      pendingConfirmationCallback = null;
    }
    closeModal('confirmationModal');
  });
});

function checkAuth() {
  const token = getToken();
  const authSection = document.getElementById('authSection');
  const sidebar = document.querySelector('.sidebar');
  const main = document.querySelector('main');

  if (!token) {
    authSection.style.display = 'flex';
    sidebar.style.display = 'none';
    main.style.display = 'none';
  } else {
    authSection.style.display = 'none';
    sidebar.style.display = 'flex';
    main.style.display = 'block';
    fetchBooks();
  }
}

async function fetchBooks() {
  try {
    if (!getToken()) return;

    allBooks = await apiRequest(BOOKS_API_URL);
    renderAllYears(allBooks);
    renderFavorites(allBooks);
  } catch (error) {
    console.error('Error fetching books:', error);
  }
}

function setupNavigation() {
  const navItems = document.querySelectorAll('.sidebar-item');

  navItems.forEach((item) => {
    item.addEventListener('click', (event) => {
      const link = item.querySelector('a');
      if (!link || !link.getAttribute('href')) {
        return;
      }

      if (event.target.tagName === 'A') {
        event.preventDefault();
      }

      navItems.forEach((nav) => nav.classList.remove('active'));
      item.classList.add('active');

      const targetId = link.getAttribute('href').substring(1);
      showSection(targetId);
    });
  });
}

function showSection(sectionId) {
  document.querySelectorAll('main section').forEach((section) => {
    section.classList.remove('active-section');
  });

  const targetSection = document.getElementById(sectionId);
  if (targetSection) {
    targetSection.classList.add('active-section');
  }

  if (sectionId === 'favorites') {
    renderFavorites(allBooks);
  } else if (sectionId === 'genres') {
    renderGenresView(allBooks);
  } else if (sectionId === 'friends') {
    loadFriendsView();
  }
}

function renderGenresView(books) {
  const filtersContainer = document.getElementById('genreFilters');

  const genres = new Set();
  books.forEach((book) => {
    if (Array.isArray(book.genres)) {
      book.genres.forEach((genre) => genres.add(genre));
    } else if (book.genres) {
      genres.add(book.genres);
    }
  });

  const sortedGenres = Array.from(genres).sort();

  if (!document.getElementById('customGenreDropdown')) {
    filtersContainer.innerHTML = `
      <div class="dropdown-container" id="customGenreDropdown">
        <div class="dropdown-header" onclick="toggleDropdown()">
          <span id="dropdownSelectedText">Select Categories</span>
          <i class="bi bi-chevron-down"></i>
        </div>
        <div class="dropdown-list" id="dropdownList">
          <div style="padding: 8px;">
            <input type="text" id="genreSearchInput" placeholder="Search genres..."
                   style="width: 100%; padding: 8px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.3); color: white;"
                   onkeyup="filterGenreOptions(this)">
          </div>
          <div id="genreOptionsList"></div>
        </div>
      </div>
    `;

    document.addEventListener('click', (event) => {
      const dropdown = document.getElementById('customGenreDropdown');
      if (dropdown && !dropdown.contains(event.target)) {
        const list = document.getElementById('dropdownList');
        if (list) list.classList.remove('show');
      }
    });
  }

  renderGenreOptions(sortedGenres);
  updateDropdownHeader();
  filterGenres();
}

function renderGenreOptions(genresList) {
  const listContainer = document.getElementById('genreOptionsList');
  listContainer.innerHTML = '';

  genresList.forEach((genre) => {
    const label = document.createElement('label');
    label.classList.add('dropdown-item');

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = genre;
    checkbox.checked = currentGenreFilters.has(genre);
    checkbox.addEventListener('change', () => handleGenreChange(checkbox));

    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(` ${genre}`));
    listContainer.appendChild(label);
  });
}

window.filterGenreOptions = (input) => {
  const filter = input.value.toLowerCase();
  const items = document.querySelectorAll('.dropdown-item');
  items.forEach((item) => {
    const text = item.innerText.toLowerCase();
    item.style.display = text.includes(filter) ? 'flex' : 'none';
  });
};

window.toggleDropdown = () => {
  const list = document.getElementById('dropdownList');
  list.classList.toggle('show');
};

function handleGenreChange(checkbox) {
  if (checkbox.checked) {
    currentGenreFilters.add(checkbox.value);
  } else {
    currentGenreFilters.delete(checkbox.value);
  }
  updateDropdownHeader();
  filterGenres();
}

function updateDropdownHeader() {
  const textSpan = document.getElementById('dropdownSelectedText');
  if (currentGenreFilters.size === 0) {
    textSpan.innerText = 'Select Categories';
  } else {
    textSpan.innerText = `${currentGenreFilters.size} Selected`;
  }
}

function filterGenres() {
  const listContainer = document.getElementById('genresList');

  let filteredBooks = allBooks;

  if (currentGenreFilters.size > 0) {
    filteredBooks = allBooks.filter((book) => {
      const bookGenres = Array.isArray(book.genres) ? book.genres : [book.genres];
      return bookGenres.some((genre) => currentGenreFilters.has(genre));
    });
  }

  listContainer.innerHTML = '';
  if (filteredBooks.length === 0) {
    listContainer.innerHTML =
      '<p class="no-books-msg">No books found for these genres.</p>';
    return;
  }

  filteredBooks.forEach((book) => {
    listContainer.appendChild(createBookCard(book));
  });
}

function renderAllYears(books) {
  const container = document.getElementById('allYears');
  container.innerHTML = `
    <div class="main-header">
      <h2 class="section-title">My Reading Journey</h2>
      <button class="btn-add-year" onclick="openAddYearModal()" title="Add a new year">
        <i class="bi bi-plus-lg"></i> Add Year
      </button>
    </div>
  `;

  const booksByYear = books.reduce((acc, book) => {
    const year = book.readingYear || 'Unknown';
    if (!acc[year]) acc[year] = [];
    acc[year].push(book);
    return acc;
  }, {});

  Object.keys(booksByYear).forEach((year) => {
    booksByYear[year].sort((a, b) => (a.order || 0) - (b.order || 0));
  });

  if (!window.customAddedYears) window.customAddedYears = new Set();

  window.customAddedYears.forEach((year) => {
    if (!booksByYear[year]) booksByYear[year] = [];
  });

  const sortedYears = Object.keys(booksByYear).sort((a, b) => Number(b) - Number(a));
  const currentYear = String(new Date().getFullYear());

  if (!sortedYears.includes(currentYear)) {
    sortedYears.unshift(currentYear);
    booksByYear[currentYear] = [];
  }

  if (window.customAddedYears.size > 0) {
    sortedYears.sort((a, b) => Number(b) - Number(a));
  }

  const uniqueYears = [...new Set(sortedYears)];

  uniqueYears.forEach((year) => {
    const yearSection = document.createElement('div');
    yearSection.classList.add('year-section');
    yearSection.setAttribute('data-year', year);

    const isCollapsed = collapsedYears.has(String(year));
    if (isCollapsed) {
      yearSection.classList.add('collapsed');
    }

    const bookCount = booksByYear[year].length;

    const yearHeader = document.createElement('div');
    yearHeader.classList.add('year-header');
    yearHeader.innerHTML = `
      <h3>${escapeHtml(year)} <span style="font-size: 0.8em; opacity: 0.6; margin-left: 10px;">(${bookCount} books)</span></h3>
      <div class="year-header-actions">
        <button class="add-book-btn" onclick="openRegisterModal('${escapeHtml(year)}')">
          <i class="bi bi-plus-lg"></i> Add
        </button>
        <div class="year-actions-group">
          <button class="btn-icon-action" onclick="openEditYearModal('${escapeHtml(year)}')" title="Edit Year">
            <i class="bi bi-pencil"></i>
          </button>
          <button class="btn-icon-action delete" onclick="deleteYear('${escapeHtml(year)}')" title="Delete Year">
            <i class="bi bi-trash"></i>
          </button>
        </div>
        <button class="btn-minimize ${isCollapsed ? 'collapsed' : ''}" onclick="toggleYearCollapse('${escapeHtml(year)}', this)">
          <i class="bi bi-chevron-up"></i>
        </button>
      </div>
    `;

    const booksGrid = document.createElement('div');
    booksGrid.classList.add('books-grid');

    if (bookCount === 0) {
      booksGrid.innerHTML =
        '<p class="no-books-msg">No books registered this year yet.</p>';
    } else {
      booksByYear[year].forEach((book) => {
        booksGrid.appendChild(createBookCard(book));
      });
    }

    yearSection.appendChild(yearHeader);
    yearSection.appendChild(booksGrid);
    container.appendChild(yearSection);
  });
}

window.toggleYearCollapse = (year, button) => {
  if (collapsedYears.has(year)) {
    collapsedYears.delete(year);
  } else {
    collapsedYears.add(year);
  }

  const section = button.closest('.year-section');
  section.classList.toggle('collapsed');
  button.classList.toggle('collapsed');
};

window.openAddYearModal = () => {
  document.getElementById('addYearForm').reset();
  document.getElementById('addYearModal').style.display = 'block';
};

function handleAddYearSubmit(event) {
  event.preventDefault();
  const yearInput = document.getElementById('newYearInput').value.trim();

  if (yearInput && !Number.isNaN(Number(yearInput)) && yearInput.length === 4) {
    if (!window.customAddedYears) window.customAddedYears = new Set();
    window.customAddedYears.add(yearInput);

    closeModal('addYearModal');
    renderAllYears(allBooks);
  } else {
    alert('Please enter a valid 4-digit year.');
  }
}

window.openEditYearModal = (year) => {
  document.getElementById('editYearForm').reset();
  document.getElementById('originalYear').value = year;
  document.getElementById('editYearInput').value = year;
  document.getElementById('editYearModal').style.display = 'block';
};

async function handleEditYearSubmit(event) {
  event.preventDefault();
  const originalYear = document.getElementById('originalYear').value;
  const newYear = document.getElementById('editYearInput').value;

  if (!newYear || Number.isNaN(Number(newYear))) return;

  try {
    const data = await apiRequest(`${BOOKS_API_URL}/years/${originalYear}`, {
      method: 'PATCH',
      body: { newYear: Number(newYear) }
    });

    if (window.customAddedYears && window.customAddedYears.has(originalYear)) {
      window.customAddedYears.delete(originalYear);
      window.customAddedYears.add(newYear);
    }

    closeModal('editYearModal');
    await fetchBooks();

    if (data.result && data.result.modifiedCount > 0) {
      alert(`Success! Updated ${data.result.modifiedCount} books to year ${newYear}.`);
    } else if (window.customAddedYears && window.customAddedYears.has(newYear)) {
      alert(`Success! Renamed empty year to ${newYear}.`);
    } else {
      alert('Year updated (No books were moved).');
    }
  } catch (error) {
    console.error('Error updating year:', error);
    alert(`Error: ${error.message}`);
  }
}

function openConfirmationModal(message, callback) {
  document.getElementById('confirmationMessage').innerText = message;
  pendingConfirmationCallback = callback;
  document.getElementById('confirmationModal').style.display = 'block';
}

window.deleteYear = (year) => {
  openConfirmationModal(
    `Are you sure you want to delete the year ${year}? ALL books in this year will be deleted!`,
    async () => {
      try {
        await apiRequest(`${BOOKS_API_URL}/years/${year}`, {
          method: 'DELETE'
        });

        alert(`Year ${year} deleted.`);
        if (window.customAddedYears) window.customAddedYears.delete(String(year));
        await fetchBooks();
      } catch (error) {
        console.error('Error deleting year:', error);
        alert(`Error: ${error.message}`);
      }
    }
  );
};

function renderFavorites(books) {
  const container = document.getElementById('favoritesList');
  const favoriteBooks = books.filter((book) => book.isFavorite);

  container.innerHTML = '';

  if (favoriteBooks.length === 0) {
    container.innerHTML =
      '<p class="no-books-msg">You haven\'t added any favorites yet.</p>';
    return;
  }

  favoriteBooks.forEach((book) => {
    container.appendChild(createBookCard(book));
  });
}

function createBookCard(book) {
  const bookCard = document.createElement('div');
  bookCard.classList.add('book-card');

  const heartIcon = document.createElement('div');
  heartIcon.classList.add('favorite-btn');
  if (book.isFavorite) heartIcon.classList.add('active');
  heartIcon.innerHTML = book.isFavorite
    ? '<i class="bi bi-heart-fill"></i>'
    : '<i class="bi bi-heart"></i>';
  heartIcon.onclick = (event) => {
    event.stopPropagation();
    toggleFavorite(book, heartIcon);
  };

  bookCard.onclick = () => openDetailsModal(book);

  const statusMeta = getStatusMeta(book.status);
  const coverImg = book.coverUrl
    ? `<img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)}">`
    : '<div class="no-cover"><i class="bi bi-book"></i><br>No Cover</div>';

  const authorsText = Array.isArray(book.authors)
    ? book.authors.join(', ')
    : book.authors || '';

  bookCard.innerHTML = `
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

  bookCard.appendChild(heartIcon);
  return bookCard;
}

async function toggleFavorite(book, iconElement) {
  const newStatus = !book.isFavorite;

  book.isFavorite = newStatus;
  iconElement.classList.toggle('active');
  iconElement.innerHTML = newStatus
    ? '<i class="bi bi-heart-fill"></i>'
    : '<i class="bi bi-heart"></i>';

  try {
    await apiRequest(`${BOOKS_API_URL}/${book._id}`, {
      method: 'PATCH',
      body: { isFavorite: newStatus }
    });
  } catch (error) {
    book.isFavorite = !newStatus;
    iconElement.classList.toggle('active');
    iconElement.innerHTML = !newStatus
      ? '<i class="bi bi-heart-fill"></i>'
      : '<i class="bi bi-heart"></i>';
    console.error('Error updating favorite:', error);
    alert(`Failed to update favorite: ${error.message}`);
  }
}

window.openRegisterModal = (year) => {
  document.getElementById('registerForm').reset();
  document.getElementById('modalAction').innerText = 'Register';
  document.getElementById('modalYear').innerText = year;
  document.getElementById('bookYear').value = year;
  document.getElementById('bookId').value = '';
  document.getElementById('registerModal').style.display = 'block';
};

window.openEditModal = (book) => {
  closeModal('detailsModal');
  document.getElementById('modalAction').innerText = 'Edit';

  const year = book.readingYear || new Date().getFullYear();
  document.getElementById('modalYear').innerText = year;
  document.getElementById('bookYear').value = year;
  document.getElementById('bookId').value = book._id;

  document.getElementById('title').value = book.title || '';
  document.getElementById('authors').value = Array.isArray(book.authors)
    ? book.authors.join(', ')
    : book.authors || '';
  document.getElementById('publisher').value = book.publisher || '';
  document.getElementById('publicationYear').value = book.publicationYear || '';
  document.getElementById('genres').value = Array.isArray(book.genres)
    ? book.genres.join(', ')
    : book.genres || '';
  document.getElementById('pages').value = book.pages || '';
  document.getElementById('rating').value = book.rating ?? '';
  document.getElementById('coverUrl').value = book.coverUrl || '';
  document.getElementById('synopsis').value = book.synopsis || '';
  document.getElementById('status').value = book.status || 'want_to_read';

  document.getElementById('registerModal').style.display = 'block';
};

window.openDetailsModal = (book) => {
  const detailsContainer = document.getElementById('bookDetails');
  const statusMeta = getStatusMeta(book.status);
  const coverImg = book.coverUrl
    ? `<img src="${escapeHtml(book.coverUrl)}" alt="${escapeHtml(book.title)}" class="detail-cover">`
    : '<div class="no-cover-detail"><i class="bi bi-book"></i></div>';

  const authorsText = Array.isArray(book.authors)
    ? book.authors.join(', ')
    : book.authors || '';
  const genresText = Array.isArray(book.genres)
    ? book.genres.join(', ')
    : book.genres || '';

  detailsContainer.innerHTML = `
    <div class="detail-layout">
      <div class="detail-image">
        ${coverImg}
      </div>
      <div class="detail-info">
        <h3>${escapeHtml(book.title)}</h3>
        <p><strong>Author:</strong> ${escapeHtml(authorsText)}</p>
        <div class="detail-meta">
          <p><strong>Publisher:</strong> ${escapeHtml(book.publisher || '-')}</p>
          <p><strong>Year:</strong> ${book.publicationYear ?? '-'}</p>
          <p><strong>Pages:</strong> ${book.pages ?? '-'}</p>
        </div>
        <p><strong>Genres:</strong> ${escapeHtml(genresText || '-')}</p>
        <div class="rating-display">
          <strong>Rating:</strong> <span class="stars">${renderStars(book.rating)}</span> (${book.rating ?? '-'}/10)
        </div>
        <div class="status-badge ${statusMeta.cssClass}">${escapeHtml(statusMeta.label)}</div>

        <div class="synopsis">
          <h4>Synopsis</h4>
          <p>${escapeHtml(book.synopsis || 'No synopsis available.')}</p>
        </div>

        <div class="action-buttons">
          <button class="btn-edit" id="btnEdit"><i class="bi bi-pencil"></i> Edit</button>
          <button class="btn-delete" id="btnDelete"><i class="bi bi-trash"></i> Delete</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('detailsModal').style.display = 'block';

  document.getElementById('btnEdit').onclick = () => openEditModal(book);
  document.getElementById('btnDelete').onclick = () => deleteBook(book._id);
};

function renderStars(rating) {
  if (rating === null || rating === undefined || rating === '') return '';
  const stars = Math.round(Number(rating) / 2);
  let html = '';
  for (let index = 0; index < 5; index += 1) {
    html +=
      index < stars
        ? '<i class="bi bi-star-fill"></i>'
        : '<i class="bi bi-star"></i>';
  }
  return html;
}

window.closeModal = (modalId) => {
  document.getElementById(modalId).style.display = 'none';
};

window.onclick = function (event) {
  if (event.target.classList.contains('modal')) {
    event.target.style.display = 'none';
  }
};

async function handleBookFormSubmit(event) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const bookId = String(formData.get('bookId') || '').trim();

  const rawAuthors = String(formData.get('authors') || '');
  const rawGenres = String(formData.get('genres') || '');

  const bookData = {
    title: String(formData.get('title') || '').trim(),
    authors: rawAuthors
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
    publisher: String(formData.get('publisher') || '').trim(),
    publicationYear: formData.get('publicationYear'),
    genres: rawGenres
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
    pages: formData.get('pages'),
    rating: formData.get('rating'),
    coverUrl: String(formData.get('coverUrl') || '').trim(),
    synopsis: String(formData.get('synopsis') || '').trim(),
    status: String(formData.get('status') || 'want_to_read'),
    readingYear: Number(formData.get('readingYear'))
  };

  try {
    if (bookId) {
      await apiRequest(`${BOOKS_API_URL}/${bookId}`, {
        method: 'PATCH',
        body: bookData
      });
    } else {
      await apiRequest(BOOKS_API_URL, {
        method: 'POST',
        body: bookData
      });
    }

    closeModal('registerModal');
    event.target.reset();
    await fetchBooks();
  } catch (error) {
    console.error('Error submitting book form:', error);
    alert(`Error: ${error.message}`);
  }
}

async function deleteBook(id) {
  openConfirmationModal('Are you sure you want to delete this book?', async () => {
    try {
      await apiRequest(`${BOOKS_API_URL}/${id}`, {
        method: 'DELETE'
      });

      closeModal('detailsModal');
      await fetchBooks();
    } catch (error) {
      console.error('Error deleting book:', error);
      alert(`Error: ${error.message}`);
    }
  });
}

window.switchAuthTab = (tab) => {
  document.querySelectorAll('.auth-tab').forEach((item) => {
    item.classList.remove('active');
  });
  document.querySelectorAll('.auth-form').forEach((form) => {
    form.classList.remove('active');
  });
  document.querySelector('.auth-tabs').style.display = 'flex';

  if (tab === 'login') {
    document.querySelectorAll('.auth-tab')[0].classList.add('active');
    document.getElementById('userLoginForm').classList.add('active');
  } else if (tab === 'register') {
    document.querySelectorAll('.auth-tab')[1].classList.add('active');
    document.getElementById('userRegisterForm').classList.add('active');
  } else if (tab === 'forgot') {
    document.querySelector('.auth-tabs').style.display = 'none';
    document.getElementById('forgotForm').classList.add('active');
  } else if (tab === 'reset') {
    document.querySelector('.auth-tabs').style.display = 'none';
    document.getElementById('resetForm').classList.add('active');
  }
};

async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;

  try {
    const data = await apiRequest(`${AUTH_API_URL}/login`, {
      method: 'POST',
      auth: false,
      body: { email, password }
    });

    setToken(data.token);
    checkAuth();
  } catch (error) {
    console.error('Login error:', error);
    alert(`Login failed: ${error.message}`);
  }
}

async function handleRegisterUser(event) {
  event.preventDefault();
  const name = document.getElementById('registerName').value;
  const email = document.getElementById('registerEmail').value;
  const password = document.getElementById('registerPassword').value;

  try {
    await apiRequest(`${AUTH_API_URL}/register`, {
      method: 'POST',
      auth: false,
      body: { name, email, password }
    });

    switchAuthTab('login');
  } catch (error) {
    console.error('Registration error:', error);
    alert(`Error: ${error.message}`);
  }
}

window.togglePasswordVisibility = (inputId, icon) => {
  const input = document.getElementById(inputId);
  if (input.type === 'password') {
    input.type = 'text';
    icon.classList.remove('bi-eye-slash');
    icon.classList.add('bi-eye');
  } else {
    input.type = 'password';
    icon.classList.remove('bi-eye');
    icon.classList.add('bi-eye-slash');
  }
};

async function handleForgotPassword(event) {
  event.preventDefault();
  const email = document.getElementById('forgotEmail').value;

  try {
    await apiRequest(`${AUTH_API_URL}/forgot-password`, {
      method: 'POST',
      auth: false,
      body: { email }
    });

    alert('Code sent to your email!');
    document.getElementById('resetEmail').value = email;
    switchAuthTab('reset');
  } catch (error) {
    console.error('Forgot password error:', error);
    alert(`Error: ${error.message}`);
  }
}

async function handleResetPassword(event) {
  event.preventDefault();
  const email = document.getElementById('resetEmail').value;
  const code = document.getElementById('resetCode').value;
  const newPassword = document.getElementById('newPassword').value;

  try {
    await apiRequest(`${AUTH_API_URL}/reset-password`, {
      method: 'POST',
      auth: false,
      body: { email, code, newPassword }
    });

    alert('Password updated successfully! Please login.');
    switchAuthTab('login');
  } catch (error) {
    console.error('Reset password error:', error);
    alert(`Error: ${error.message}`);
  }
}

window.logout = () => {
  clearToken();
  checkAuth();
};
