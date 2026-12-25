import { icon } from '../utils/icons.js';
import { escapeHtml } from '../utils/dom.js';

const TOAST_VARIANTS = {
  success: {
    iconName: 'checkCircle',
    accentClass: 'text-success border-success/30'
  },
  error: {
    iconName: 'alertCircle',
    accentClass: 'text-danger border-danger/30'
  },
  info: {
    iconName: 'info',
    accentClass: 'text-info border-info/30'
  }
};

export function showToast(message, variant = 'info', durationMs = 3600) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const config = TOAST_VARIANTS[variant] || TOAST_VARIANTS.info;

  const toast = document.createElement('div');
  toast.setAttribute('role', 'status');
  toast.className = `toast-enter pointer-events-auto flex items-start gap-3 max-w-sm w-full px-4 py-3 rounded-xl bg-elevated border ${config.accentClass} shadow-lg text-sm`;
  toast.innerHTML = `
    <span class="shrink-0 mt-0.5">${icon(config.iconName, 'w-4 h-4')}</span>
    <span class="flex-1 text-ink leading-snug">${escapeHtml(message)}</span>
    <button type="button" class="shrink-0 text-ink-muted hover:text-ink transition-colors" aria-label="Dismiss notification">
      ${icon('x', 'w-4 h-4')}
    </button>
  `;

  const dismiss = () => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(6px)';
    toast.style.transition = 'opacity 0.16s ease, transform 0.16s ease';
    setTimeout(() => toast.remove(), 160);
  };

  toast.querySelector('button').addEventListener('click', dismiss);
  container.appendChild(toast);

  if (durationMs > 0) {
    setTimeout(dismiss, durationMs);
  }
}
