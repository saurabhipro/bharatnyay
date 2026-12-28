import { createContext, lazy, Suspense, useCallback, useContext, useState, type ReactNode } from 'react';
import { HEARINGS } from '../content/hearings';
const HearingRoom = lazy(() => import('../components/HearingRoom'));
export type From = { x: number; y: number; w: number; h: number };
const Ctx = createContext<(id: string, from?: From) => void>(() => {});
/* openHearing('evidence') works from any page */
export const useHearing = () => useContext(Ctx);
export function HearingProvider({ children }: { children: ReactNode }) {
  const [s, set] = useState<{ i: number; from?: From } | null>(null), open = useCallback((id: string, from?: From) => set({ i: Math.max(0, HEARINGS.findIndex(h => h.id === id)), from }), []);
  return <Ctx.Provider value={open}>{children}<Suspense fallback={null}>{s && <HearingRoom start={s.i} from={s.from} onClose={() => set(null)} />}</Suspense></Ctx.Provider>;
}
