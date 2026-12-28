import { useLayoutEffect, useState, type FormEvent } from 'react';
import { Mark } from './App';
import { words, type Lang } from './copy';
import { pageOf, send, signInOf, still } from './env';

/** Where a password link opens: /login/reset/<token>. The token works once, and never leaves this address. */
export function Reset({ start, token }: { start: Lang; token: string }) {
  const [lang, setLang] = useState(start), [a, setA] = useState(''), [b, setB] = useState(''), [show, setShow] = useState(false), [err, setErr] = useState<'' | 'short' | 'differ' | 'used' | 'weak' | 'many' | 'failed'>(''), [state, go] = useState<'' | 'busy' | 'done'>(''), T = words(lang), R = T.reset;
  useLayoutEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = T.dir; document.title = `${R.h} · ${T.name}`; }, [lang, T, R]);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (a.length < 10) return setErr('short'); if (a !== b) return setErr('differ'); setErr(''); go('busy');
    const { status } = await send('auth/reset', { token, password: a }); if (status === 200) return go('done'); go(''); setErr(status === 410 ? 'used' : status === 422 ? 'weak' : status === 429 ? 'many' : 'failed');
  };
  const field = (id: string, label: string, v: string, set: (s: string) => void) => <label htmlFor={id}><span>{label}</span><input id={id} type={show ? 'text' : 'password'} autoComplete="new-password" dir="ltr" value={v} maxLength={200} aria-invalid={!!err} aria-describedby="r-err" onChange={e => { set(e.target.value); setErr(''); }} /></label>;
  return <main className="gate" style={{ backgroundImage: `url(${still(7)})` }}><div className="wrap" style={{ display: 'grid', gap: 24 }}>
    <a className="brand" href={pageOf(lang)}><Mark /><b>{T.name}</b></a>
    <div className="card"><h2>{R.h}</h2>{state === 'done' ? <><p className="ok" role="status">{R.done}</p><p style={{ marginTop: 20 }}><a className="btn" href={signInOf(lang)}>{T.signin}</a></p></> : <><p>{R.p}</p><form onSubmit={submit} noValidate>{field('r-a', R.a, a, setA)}{field('r-b', R.b, b, setB)}<label className="check"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /><span>{R.show}</span></label><button className="btn" disabled={state === 'busy'}>{R.go}</button><p id="r-err" className="bad" role="alert">{err && R[err]}</p></form></>}
      <p className="links"><a className="link" href={pageOf(lang)}>{R.home}</a><button type="button" className="link" lang={lang === 'en' ? 'ar' : 'en'} onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}>{T.other}</button></p></div>
  </div></main>;
}
