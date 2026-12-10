import { cookies, headers } from 'next/headers';
import { config } from '@/lib/domain';
import { asTheme, THEME_COOKIE, type Theme, type ThemeArea } from '@/lib/theme';

/** The saved choice for one side of the site, or the deployment default. */
export async function themeOf(area: ThemeArea): Promise<Theme> {
  return asTheme((await cookies()).get(THEME_COOKIE[area])?.value) ?? config.defaultTheme();
}

/** Which side a full page load is on: src/proxy.ts marks back-office and staff sign-in pages; everything else is the shop. */
export async function pageArea(): Promise<ThemeArea> {
  return (await headers()).get('x-erp-area') === 'staff' ? 'staff' : 'shop';
}
