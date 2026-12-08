/**
 * GLOBAL THEME MANAGER CONTEXT (ThemeContext.jsx)
 * 
 * For Beginners:
 * This context is responsible for managing the light/dark mode styling throughout the website.
 * 
 * Key Concepts:
 * 1. useState with Lazy Initialization: 
 *    We initialize state using a function: `() => localStorage.getItem(STORAGE_KEY) || 'dark'`.
 *    This reads from the browser's disk (LocalStorage) only once on page load rather than on every single component re-render,
 *    improving frontend performance.
 * 2. useEffect for CSS Syncing:
 *    Whenever the `theme` variable changes, this hook runs and modifies the class list of the primary HTML element (`<html>`).
 *    TailwindCSS reads the class list on `<html>` to toggle standard light/dark modes (e.g. `dark:bg-slate-900`).
 * 3. LocalStorage persistence:
 *    Saves the choice so that if the user reloads the browser, their theme setting is remembered.
 */

import { createContext, useContext, useState, useEffect } from 'react';
import { flushSync } from 'react-dom';

// The key used to save/read the chosen theme string from the browser local storage.
const STORAGE_KEY = 'algotrade_theme';

// Initialize the context to hold the state. Defaults to null.
const ThemeContext = createContext(null);

/**
 * ThemeProvider Wrapper Component
 * Mounts at the root level of our app to share theme variables and handlers with all child elements.
 */
export function ThemeProvider({ children }) {
  // Define our theme state. Lazily checks local storage first, defaulting to 'dark'.
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem(STORAGE_KEY) || 'dark';
  });

  // useEffect runs every time the `theme` state updates.
  // It synchronizes the state with the actual HTML DOM element class list and updates the cache.
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    // Write preference to storage disk
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  // Toggle between dark and light themes with a smooth corner-to-corner reveal transition
  const toggleTheme = (event) => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    const supportsViewTransition =
      typeof document !== 'undefined' &&
      typeof document.startViewTransition === 'function' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!supportsViewTransition) {
      setTheme(nextTheme);
      return;
    }

    const x = event?.clientX ?? window.innerWidth;
    const y = event?.clientY ?? 0;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = document.startViewTransition(() => {
      flushSync(() => {
        setTheme(nextTheme);
      });
      const root = document.documentElement;
      if (nextTheme === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 550,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {});
  };

  return (
    // Broadcast the values to the rest of the application
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, isDark: theme === 'dark' }}>
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * useTheme custom consumer Hook
 * Simplifies syntax for using this context inside standard page components.
 * 
 * Example usage in a component:
 * const { isDark, toggleTheme } = useTheme();
 */
export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};
