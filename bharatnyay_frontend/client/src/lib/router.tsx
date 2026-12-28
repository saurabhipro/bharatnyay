import { createContext, useCallback, useContext, useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { scrollTop } from './scroll';

/* Paths match the Odoo site. The preview build has no server, so it keeps the path in the hash: /odr/what-is -> #odr--what-is */
const toHash = (p: string) => '#' + (p === '/' ? 'home' : p.slice(1).replace(/\//g, '--'));
const read = () => { if (!__PREVIEW__) return location.pathname.replace(/\/+$/, '') || '/'; const h = location.hash.slice(1); return !h || h === 'home' ? '/' : '/' + h.replace(/--/g, '/'); };
export const href = (p: string) => (__PREVIEW__ ? toHash(p) : p);

const Ctx = createContext<{ path: string; go: (p: string) => void }>({ path: '/', go: () => {} });
export const useRouter = () => useContext(Ctx);

export function Router({ children }: { children: ReactNode }) {
  const [path, set] = useState(read);
  useEffect(() => { const f = () => { set(read()); scrollTop(); }; addEventListener('popstate', f); addEventListener('hashchange', f); return () => { removeEventListener('popstate', f); removeEventListener('hashchange', f); }; }, []);
  const go = useCallback((p: string) => {
    if (p === read()) return scrollTop(true);
    if (__PREVIEW__) location.hash = toHash(p); else { history.pushState(null, '', p); set(p); scrollTop(); }
  }, []);
  return <Ctx.Provider value={{ path, go }}>{children}</Ctx.Provider>;
}
export function Link({ to, onClick, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const { go, path } = useRouter();
  return <a href={href(to)} aria-current={path === to ? 'page' : undefined} {...rest} onClick={e => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to); }} />;
}
