import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext({
  isDark: true,
  toggleTheme: () => {},
  setTheme: () => {}
});

function getInitialIsDark() {
  try {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    if (window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
  } catch (err) {
    console.warn('Could not read theme preference:', err);
  }
  return true;
}

function applyThemeToDOM(isDark) {
  const root = document.documentElement;
  const body = document.body;
  const addClass = isDark ? 'dark-mode' : 'light-mode';
  const removeClass = isDark ? 'light-mode' : 'dark-mode';

  root.classList.add(addClass);
  root.classList.remove(removeClass);
  root.setAttribute('data-theme', isDark ? 'dark' : 'light');
  root.style.colorScheme = isDark ? 'dark' : 'light';

  if (body) {
    body.classList.add(addClass);
    body.classList.remove(removeClass);
  }
}

export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(() => {
    const initial = getInitialIsDark();
    applyThemeToDOM(initial);
    return initial;
  });

  useEffect(() => {
    applyThemeToDOM(isDark);
    try {
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
    } catch (err) {
      console.warn('Could not persist theme preference:', err);
    }
  }, [isDark]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === 'theme' && (e.newValue === 'dark' || e.newValue === 'light')) {
        setIsDark(e.newValue === 'dark');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const toggleTheme = () => setIsDark((prev) => !prev);
  const setTheme = (mode) => setIsDark(mode === 'dark');

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
