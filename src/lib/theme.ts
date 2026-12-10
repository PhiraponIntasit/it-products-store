// The storefront and the back office keep their own light/dark choice: a customer's pick never changes the
// back office, and staff switching the back office to dark leave the shop as the customer set it.
export type Theme = 'light' | 'dark';
export const THEME_COOKIE = { staff: 'erp_theme', shop: 'shop_theme' } as const;
export type ThemeArea = keyof typeof THEME_COOKIE;
export const asTheme = (v: string | undefined | null): Theme | null => (v === 'light' || v === 'dark' ? v : null);
