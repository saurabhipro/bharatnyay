import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import { motion } from 'framer-motion';
import { Footer } from './components/Footer';
import { Companion } from './components/Companion';
import { asset } from './lib/util';
import { Header } from './components/Header';
import { HearingProvider } from './context/HearingContext';
import { ReduceMotionProvider, useReduceMotion } from './context/ReduceMotionContext';
import { Router, useRouter } from './lib/router';
import { ScrollTrigger, smooth } from './lib/scroll';
import { useGround } from './lib/ground';
import Home from './pages/Home';
import { About, Contact, Features, HowItWorks, Legal, ModelClause, NotFound, Thanks, WhatIsOdr } from './pages/Inner';
const Rules = lazy(() => import('./pages/Rules'));
/* sign-in, workspace and borrower pages. The live build gets its data from Sulhe, the preview build uses invented cases. */
const Desk = lazy(() => import('./desk'));
const isDesk = (p: string) => /^\/(login|desk|my-case|bn)(\/|$)/.test(p);
/* The live site's sign-in and workspace are the BharatNyay portal (/en/signin, /en/workspace). These React pages stay in the build, hidden: their addresses lead there. Password links (/login/reset/…) still open here. */
const portalOf = (p: string) => (!import.meta.env.PROD || __PREVIEW__ ? '' : p === '/login' ? '/en/signin' : /^\/desk(\/|$)/.test(p) ? '/en/workspace' : '');

const ROUTES: Record<string, [ComponentType, string]> = {
  '/': [Home, 'Online Dispute Resolution Platform'], '/features': [Features, 'Platform Features'], '/how-it-works': [HowItWorks, 'How It Works'], '/odr/what-is': [WhatIsOdr, 'What is ODR?'],
  '/odr/arbitration': [Rules, 'Arbitration Rules'], '/odr/mediation': [Rules, 'Mediation & Conciliation Rules'], '/odr/model-clause': [ModelClause, 'ODR Model Clause'], '/about': [About, 'About'], '/contactus': [Contact, 'Contact Us'], '/contactus-thank-you': [Thanks, 'Thank You'],
  '/terms-and-conditions': [Legal, 'Terms and Conditions'], '/privacy-policy': [Legal, 'Privacy Policy'], '/cookie-policy': [Legal, 'Cookie Policy'],
};
/* preloader: waits for the first courtroom picture and the typeface, never longer than 6 seconds */
function Preloader() {
  const [p, set] = useState(0), [off, setOff] = useState(false);
  useEffect(() => { let n = 0; const tick = () => { n++; set(n / 3); }, img = new Image(); img.onload = img.onerror = tick; img.src = asset(innerWidth / innerHeight < 1.15 ? 'model/n00.webp' : 'model/d13.webp'); document.fonts.ready.then(tick); requestAnimationFrame(tick); const t = setTimeout(() => set(1), 6000); return () => clearTimeout(t); }, []);
  useEffect(() => { if (p >= 1) { const t = setTimeout(() => setOff(true), 700); return () => clearTimeout(t); } }, [p]);
  if (off) return null; return <div className={`pre${p >= 1 ? ' done' : ''}`} role="status" aria-label="Loading"><div><span>BharatNyay</span><b>{Math.round(p * 100)}</b></div><i style={{ transform: `scaleX(${p})` }} /></div>;
}
function Shell() {
  const { path } = useRouter(), { reduced } = useReduceMotion(), desk = isDesk(path), [C, title] = desk ? [NotFound, path === '/login' ? 'Sign in' : 'Workspace'] : ROUTES[path] ?? [NotFound, 'Page not found'];
  useEffect(() => { smooth(!reduced && !desk); return () => smooth(false); }, [reduced, desk]);
  useGround(desk ? '' : path);
  useEffect(() => { document.title = `${title} | BharatNyay`; const t = setTimeout(() => ScrollTrigger.refresh(), 250); return () => clearTimeout(t); }, [title, path]);
  const portal = portalOf(path);
  useEffect(() => { if (portal) location.replace(portal); }, [portal]);
  if (portal) return <div style={{ height: '100vh' }} />;
  if (desk) return <Suspense fallback={<div style={{ height: '100vh' }} />}><Desk /></Suspense>;
  return <><a className="skip" href="#main" onClick={e => { e.preventDefault(); const m = document.querySelector('main'); m?.setAttribute('tabindex', '-1'); m?.focus(); }}>Skip to content</a><Header /><motion.div key={path} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45 }}><Suspense fallback={<div style={{ height: '100vh' }} />}><C /></Suspense><Footer /></motion.div><Companion key={'c' + path} /><Preloader /></>;
}
export default () => <ReduceMotionProvider><Router><HearingProvider><Shell /></HearingProvider></Router></ReduceMotionProvider>;
