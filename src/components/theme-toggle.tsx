'use client';
import { useLayoutEffect, useState } from 'react';
import { THEME_COOKIE, asTheme, type Theme, type ThemeArea } from '@/lib/theme';
import { MoonIcon, SunIcon } from './icons';

const saved = (area: ThemeArea) => asTheme(document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE[area]}=([^;]*)`))?.[1]);

export function ThemeToggle({ initial, area = 'staff', className = 'btn btn-secondary btn-icon' }: { initial: Theme; area?: ThemeArea; className?: string }) {
  const [theme, setTheme] = useState(initial);
  const isDark = theme === 'dark';
  const toggle = () => {
    const t = isDark ? 'light' : 'dark';
    document.cookie = `${THEME_COOKIE[area]}=${t}; path=/; max-age=31536000; samesite=lax`;
    const apply = () => document.documentElement.setAttribute('data-theme', t);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (d.startViewTransition && !reduce) d.startViewTransition(apply); else apply();
    setTheme(t);
  };
  return (
    <button type="button" className={className} onClick={toggle} title={isDark ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'} aria-label={isDark ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}>
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

/** Puts the page in its own side's theme when the visitor moves between the shop and the back office without a full
 *  page load (the root <html> is shared, so its data-theme would otherwise keep the side they came from). */
export function ThemeSync({ area, initial }: { area: ThemeArea; initial: Theme }) {
  useLayoutEffect(() => { document.documentElement.setAttribute('data-theme', saved(area) ?? initial); }, [area, initial]);
  return null;
}
