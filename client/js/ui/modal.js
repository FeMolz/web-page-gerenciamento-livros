let activeConfirmResolve = null;

export function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
  document.body.classList.add('overflow-hidden');
}

export function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');

  const anyOpen = document.querySelector('[data-modal].flex');
  if (!anyOpen) {
    document.body.classList.remove('overflow-hidden');
  }
}

export function closeAllModals() {
  document.querySelectorAll('[data-modal].flex').forEach((modal) => {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  });
  document.body.classList.remove('overflow-hidden');
  if (activeConfirmResolve) {
    const resolve = activeConfirmResolve;
    activeConfirmResolve = null;
    resolve(false);
  }
}

export function confirmDialog({
  title = 'Are you sure?',
  message = 'This action cannot be undone.',
  confirmLabel = 'Delete',
  destructive = true
}) {
  return new Promise((resolve) => {
    const titleEl = document.getElementById('confirmModalTitle');
    const messageEl = document.getElementById('confirmationMessage');
    const confirmBtn = document.getElementById('confirmBtn');

    if (titleEl) titleEl.textContent = title;
    if (messageEl) messageEl.textContent = message;
    if (confirmBtn) {
      confirmBtn.textContent = confirmLabel;
      confirmBtn.className = destructive
        ? 'px-4 py-2 rounded-lg text-sm font-medium bg-danger text-white hover:opacity-90 transition-opacity'
        : 'px-4 py-2 rounded-lg text-sm font-medium bg-accent text-white hover:bg-accent-hover transition-colors';
    }

    activeConfirmResolve = resolve;
    openModal('confirmationModal');
  });
}

export function initModalSystem() {
  document.addEventListener('click', (event) => {
    const closeTrigger = event.target.closest('[data-close-modal]');
    if (closeTrigger) {
      const targetId = closeTrigger.getAttribute('data-close-modal');
      if (targetId === 'confirmationModal' && activeConfirmResolve) {
        const resolve = activeConfirmResolve;
        activeConfirmResolve = null;
        closeModal('confirmationModal');
        resolve(false);
        return;
      }
      closeModal(targetId);
      return;
    }

    if (event.target.matches('[data-modal]')) {
      const modalId = event.target.id;
      if (modalId === 'confirmationModal' && activeConfirmResolve) {
        const resolve = activeConfirmResolve;
        activeConfirmResolve = null;
        closeModal('confirmationModal');
        resolve(false);
        return;
      }
      closeModal(modalId);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeAllModals();
    }
  });

  const confirmBtn = document.getElementById('confirmBtn');
  if (confirmBtn) {
    confirmBtn.addEventListener('click', () => {
      if (activeConfirmResolve) {
        const resolve = activeConfirmResolve;
        activeConfirmResolve = null;
        closeModal('confirmationModal');
        resolve(true);
      }
    });
  }
}
