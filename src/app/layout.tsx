import type { Metadata } from 'next';
import { pageArea, themeOf } from '@/server/theme';
import { ToastProvider } from '@/components/toast';
import './classical.css';
import './globals.css';

export const metadata: Metadata = { title: 'COREPICK · IT Products Store Management System', description: 'Storefront · Orders · Inventory · Procurement · After-sales' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = await themeOf(await pageArea());
  return (
    <html lang="th" data-theme={theme}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <ToastProvider>
          <div className="root">{children}</div>
        </ToastProvider>
      </body>
    </html>
  );
}
