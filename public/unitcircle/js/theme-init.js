try {
  var savedTheme = (JSON.parse(localStorage.getItem('unit-circle-practice')) || {}).settings.theme;
  if (savedTheme === 'light' || savedTheme === 'dark') document.documentElement.setAttribute('data-theme', savedTheme);
} catch (e) { /* no saved settings yet */ }
