const navLinks = document.querySelectorAll('.sidebar-item');

navLinks.forEach((link) => {
  link.addEventListener('click', function () {
    navLinks.forEach((item) => item.classList.remove('active'));
    this.classList.add('active');

    if (window.innerWidth <= 768) {
      toggleSidebar();
    }
  });
});

window.toggleSidebar = () => {
  const sidebar = document.querySelector('.sidebar');
  const overlay = document.querySelector('.mobile-overlay');
  sidebar.classList.toggle('active');
  overlay.classList.toggle('active');
};
