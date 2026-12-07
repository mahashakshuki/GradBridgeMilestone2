import { useEffect, useState } from 'react';

const initialTheme = () => localStorage.getItem('gb_theme') ?? 'light';

/** Switches Bootstrap's light and dark colour modes and remembers the choice. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState(initialTheme);
  useEffect(() => {
    document.documentElement.dataset.bsTheme = theme;
    localStorage.setItem('gb_theme', theme);
  }, [theme]);
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button type="button" className="theme-toggle" onClick={() => setTheme(next)} aria-label={`Switch to ${next} mode`}>
      <span aria-hidden="true">{theme === 'dark' ? '☀️' : '🌙'}</span>
    </button>
  );
}
