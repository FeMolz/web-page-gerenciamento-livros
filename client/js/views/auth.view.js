import { AUTH_API_URL, apiRequest, setToken } from '../api.js';
import { showToast } from '../ui/toast.js';
import { setButtonLoading } from '../utils/dom.js';
import { icon } from '../utils/icons.js';

const AUTH_COPY = {
  login: {
    heading: 'Welcome Back',
    subtitle: 'Sign in to access your personal library'
  },
  register: {
    heading: 'Create Account',
    subtitle: 'Start organizing your reading journey'
  },
  forgot: {
    heading: 'Recover Password',
    subtitle: 'We will send a 6-digit reset code to your email'
  },
  reset: {
    heading: 'Reset Password',
    subtitle: 'Enter the code sent to your email and choose a new password'
  }
};

function showAuthError(message) {
  const banner = document.getElementById('authErrorBanner');
  if (!banner) return;
  if (!message) {
    banner.classList.add('hidden');
    banner.textContent = '';
    return;
  }
  banner.textContent = message;
  banner.classList.remove('hidden');
}

export function switchAuthTab(tab) {
  showAuthError('');

  const copy = AUTH_COPY[tab] || AUTH_COPY.login;
  document.getElementById('authHeading').textContent = copy.heading;
  document.getElementById('authSubtitle').textContent = copy.subtitle;

  const tabsWrapper = document.getElementById('authTabs');
  const showTabs = tab === 'login' || tab === 'register';
  tabsWrapper.classList.toggle('hidden', !showTabs);

  document.querySelectorAll('[data-auth-tab]').forEach((button) => {
    const isActive = button.getAttribute('data-auth-tab') === tab;
    button.classList.toggle('bg-accent', isActive);
    button.classList.toggle('text-white', isActive);
    button.classList.toggle('text-ink-muted', !isActive);
    button.classList.toggle('hover:text-ink', !isActive);
  });

  document.querySelectorAll('[data-auth-form]').forEach((form) => {
    const isTarget = form.getAttribute('data-auth-form') === tab;
    form.classList.toggle('hidden', !isTarget);
  });
}

export function initAuthView({ onAuthenticated }) {
  // Password visibility toggles
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.innerHTML = icon('eyeOff', 'w-4 h-4');
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-password');
      const input = document.getElementById(targetId);
      if (!input) return;
      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      btn.innerHTML = icon(isPassword ? 'eye' : 'eyeOff', 'w-4 h-4');
      btn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
    });
  });

  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchAuthTab(btn.getAttribute('data-auth-tab'));
    });
  });

  document.querySelectorAll('[data-switch-auth]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchAuthTab(btn.getAttribute('data-switch-auth'));
    });
  });

  document.getElementById('userLoginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    showAuthError('');

    const submitBtn = document.getElementById('loginSubmitBtn');
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    setButtonLoading(submitBtn, true, 'Signing in...');
    try {
      const data = await apiRequest(`${AUTH_API_URL}/login`, {
        method: 'POST',
        auth: false,
        body: { email, password }
      });

      setToken(data.token);
      event.target.reset();
      showToast('Welcome back!', 'success');
      onAuthenticated();
    } catch (error) {
      showAuthError(error.message);
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });

  document.getElementById('userRegisterForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    showAuthError('');

    const submitBtn = document.getElementById('registerSubmitBtn');
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const password = document.getElementById('registerPassword').value;

    setButtonLoading(submitBtn, true, 'Creating account...');
    try {
      await apiRequest(`${AUTH_API_URL}/register`, {
        method: 'POST',
        auth: false,
        body: { name, email, password }
      });

      event.target.reset();
      showToast('Account created! Please sign in.', 'success');
      switchAuthTab('login');
      document.getElementById('loginEmail').value = email;
    } catch (error) {
      showAuthError(error.message);
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });

  document.getElementById('forgotForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    showAuthError('');

    const submitBtn = document.getElementById('forgotSubmitBtn');
    const email = document.getElementById('forgotEmail').value.trim();

    setButtonLoading(submitBtn, true, 'Sending code...');
    try {
      await apiRequest(`${AUTH_API_URL}/forgot-password`, {
        method: 'POST',
        auth: false,
        body: { email }
      });

      showToast('Reset code sent to your email.', 'success');
      document.getElementById('resetEmail').value = email;
      switchAuthTab('reset');
    } catch (error) {
      showAuthError(error.message);
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });

  document.getElementById('resetForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    showAuthError('');

    const submitBtn = document.getElementById('resetSubmitBtn');
    const email = document.getElementById('resetEmail').value.trim();
    const code = document.getElementById('resetCode').value.trim();
    const newPassword = document.getElementById('newPassword').value;

    setButtonLoading(submitBtn, true, 'Updating...');
    try {
      await apiRequest(`${AUTH_API_URL}/reset-password`, {
        method: 'POST',
        auth: false,
        body: { email, code, newPassword }
      });

      event.target.reset();
      showToast('Password updated! Please sign in.', 'success');
      switchAuthTab('login');
      document.getElementById('loginEmail').value = email;
    } catch (error) {
      showAuthError(error.message);
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });

  switchAuthTab('login');
}
