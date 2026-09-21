window.Theme = (function() {
  function init() {
    const savedTheme = localStorage.getItem('mj_theme');
    let initialTheme = savedTheme;
    
    if (!initialTheme) {
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      initialTheme = prefersDark ? 'dark' : 'light';
    }
    
    setTheme(initialTheme);
    
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', toggle);
    }
  }

  function setTheme(themeName) {
    document.body.dataset.theme = themeName;
    localStorage.setItem('mj_theme', themeName);
    
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
      const icon = themeToggle.querySelector('i');
      if (icon) {
        icon.setAttribute('data-lucide', themeName === 'dark' ? 'sun' : 'moon');
      }
    }
    
    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }
  }

  function toggle() {
    const currentTheme = get();
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
  }

  function get() {
    return document.body.dataset.theme || 'light';
  }

  return {
    init,
    toggle,
    get
  };
})();
