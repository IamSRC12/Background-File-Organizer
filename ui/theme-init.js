try {
  document.documentElement.dataset.theme = localStorage.getItem('sortify-theme') || 'dark';
} catch (e) {}
