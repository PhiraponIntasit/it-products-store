import { allowedModules, getUser, redirectToLogin } from '@/server/auth';
import { shellData } from '@/server/queries';
import { config, MOD_LABEL, MOD_PATH, ROLE_LABEL, type Role } from '@/lib/domain';
import { Sidebar, Topbar } from '@/components/shell';
import { DemoProvider } from '@/components/demo-mode';
import { ThemeSync } from '@/components/theme-toggle';
import { themeOf } from '@/server/theme';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getUser();
  if (!me) return redirectToLogin();
  const { badges, notifs } = await shellData(me);
  const nav = allowedModules(me).map((m, i) => ({ key: m, num: String(i + 1).padStart(2, '0'), label: MOD_LABEL[m], href: MOD_PATH[m], badge: badges[m] || 0 }));
  const theme = await themeOf('staff');
  return (
    <div className="shell">
      <ThemeSync area="staff" initial={theme} />
      <Sidebar nav={nav} me={{ name: me.name, username: me.username, roleLabel: ROLE_LABEL[me.role as Role] ?? me.role, initial: me.name.charAt(0) }} />
      <main style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Topbar notifs={notifs} theme={theme} />
        <div className="content"><DemoProvider demo={config.showDemo()}>{children}</DemoProvider></div>
      </main>
    </div>
  );
}
