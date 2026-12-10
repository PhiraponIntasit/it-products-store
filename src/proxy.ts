import { NextResponse, type NextRequest } from 'next/server';

/** Passes the requested page (path + query) to server code as `x-erp-path`, so a signed-out visitor
 *  can be sent back to it after login (e.g. a link to /purchase?page=2).
 *  No auth decisions here — pages and the app layout still check the session themselves. */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set('x-erp-path', request.nextUrl.pathname + request.nextUrl.search);
  headers.set('x-erp-area', 'staff'); // the page takes the back office's light/dark choice (src/server/theme.ts)
  return NextResponse.next({ request: { headers } });
}

// The app's pages (see MOD_PATH) and the staff sign-in pages — not the shop, static files or API routes.
export const config = {
  matcher: ['/dashboard', '/inventory', '/products/:path*', '/orders/:path*', '/coupons', '/warranty', '/claims/:path*', '/chat/:path*', '/customers/:path*', '/sales', '/purchase/:path*', '/approvals', '/users', '/audit', '/login', '/forgot-password', '/reset-password'],
};
