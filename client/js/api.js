const API_BASE_URL =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:3000/api'
    : '/api';

export const BOOKS_API_URL = `${API_BASE_URL}/books`;
export const AUTH_API_URL = `${API_BASE_URL}/auth`;
export const FRIENDS_API_URL = `${API_BASE_URL}/friends`;

const AUTH_STORAGE_KEY = 'auth-token';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getToken() {
  return localStorage.getItem(AUTH_STORAGE_KEY);
}

export function setToken(token) {
  localStorage.setItem(AUTH_STORAGE_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

function getAuthHeaders(includeJsonContentType = true) {
  const headers = {};
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

function extractApiErrorMessage(payload, fallbackMessage = 'Request failed') {
  if (payload && typeof payload === 'object' && payload.error) {
    const { message, details } = payload.error;
    if (Array.isArray(details) && details.length > 0) {
      const detailMessages = details
        .map((item) => (item && item.message ? item.message : String(item)))
        .join(', ');
      return `${message} (${detailMessages})`;
    }
    return message || fallbackMessage;
  }
  return fallbackMessage;
}

export async function apiRequest(url, options = {}) {
  const { auth = true, body, headers = {}, ...restOptions } = options;
  const requestHeaders = {
    ...(auth ? getAuthHeaders(body !== undefined) : {}),
    ...(!auth && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...headers
  };

  const response = await fetch(url, {
    ...restOptions,
    headers: requestHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    if (response.status === 401 && auth) {
      clearToken();
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler();
      }
    }

    const errorMessage = extractApiErrorMessage(
      data,
      `Request failed (${response.status})`
    );
    const error = new Error(errorMessage);
    error.status = response.status;
    error.payload = data;
    throw error;
  }

  return data;
}
