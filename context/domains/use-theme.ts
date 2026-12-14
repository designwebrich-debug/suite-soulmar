'use client';

import { useState, useCallback, useEffect } from 'react';
import { logWarn } from '@/lib/logger';

export function useSoulmarTheme() {
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      return localStorage.getItem('suite_soulmar_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const applyThemeDom = useCallback((newTheme: 'light' | 'dark', disableTransitions: boolean) => {
    if (typeof document === 'undefined') return;
    let css: HTMLStyleElement | null = null;
    if (disableTransitions) {
      css = document.createElement('style');
      css.appendChild(
        document.createTextNode(
          `*, *::before, *::after {
            -webkit-transition: none !important;
            -moz-transition: none !important;
            -o-transition: none !important;
            -ms-transition: none !important;
            transition: none !important;
          }`
        )
      );
      document.head.appendChild(css);
    }

    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }

    if (css) {
      void window.getComputedStyle(css).opacity;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (css && css.parentNode) {
            css.parentNode.removeChild(css);
          }
        });
      });
    }
  }, []);

  const setTheme = useCallback(
    (newTheme: 'light' | 'dark') => {
      setThemeState(newTheme);
      try {
        localStorage.setItem('suite_soulmar_theme', newTheme);
        applyThemeDom(newTheme, true);
      } catch (e) {
        logWarn('use-theme', 'Theme storage failed', e);
      }
    },
    [applyThemeDom]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  }, [theme, setTheme]);

  useEffect(() => {
    applyThemeDom(theme, false);
  }, [applyThemeDom, theme]);

  return { theme, setTheme, toggleTheme };
}
