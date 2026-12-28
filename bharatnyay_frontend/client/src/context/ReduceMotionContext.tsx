import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

/* Follows the visitor's own system setting. Smooth scrolling, the courtroom camera and every reveal read it. */
const Ctx = createContext({ reduced: false });
export const useReduceMotion = () => useContext(Ctx);

export function ReduceMotionProvider({ children }: { children: ReactNode }) {
  const q = matchMedia('(prefers-reduced-motion: reduce)'), [reduced, set] = useState(q.matches);
  useEffect(() => { const f = () => set(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []); // eslint-disable-line
  useEffect(() => { document.documentElement.classList.toggle('still', reduced); }, [reduced]);
  return <Ctx.Provider value={{ reduced }}>{children}</Ctx.Provider>;
}
