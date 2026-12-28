'use client';
// Screens before the lobby: "Name" and "Join or host".
import { useState, type CSSProperties, type FormEvent } from 'react';
import { CODE_LENGTH, NAME_MAX, type Look } from '../room/types';
import { ART, BODY_NAMES, HAT_NAMES } from './avatar-data';
import { Avatar, Icon } from './pixels';

const any = (o: object) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]!; };
export const randomLook = (): Look => [any(ART.bodies), any(ART.colors), any(ART.faces), any(ART.hats)];

export function NameScreen({ name, look, invite, busy, error, onName, onLook, onGo }: {
  name: string; look: Look; invite: { code: string; host: string } | null; busy: boolean; error: string;
  onName: (name: string) => void; onLook: (look: Look) => void; onGo: () => void;
}) {
  const swap = (at: number, value: string) => onLook(look.map((x, i) => (i === at ? value : x)) as Look);
  const wear = (at: 0 | 3, kind: string, names: Record<string, string>) => {
    const keys = Object.keys(names), now = keys.indexOf(look[at]);
    const step = (d: number) => swap(at, keys[(now + d + keys.length) % keys.length]!);
    return (
      <div className="wr" role="group" aria-label={kind}>
        <button type="button" className="px btn small plain sq" aria-label={`Previous ${kind.toLowerCase()}`} onClick={() => step(-1)}><span><Icon name="left" /></span></button>
        <span className="wl" aria-live="polite"><small>{kind}</small><strong className="pf">{names[look[at]]}</strong></span>
        <button type="button" className="px btn small plain sq" aria-label={`Next ${kind.toLowerCase()}`} onClick={() => step(1)}><span><Icon name="right" /></span></button>
      </div>
    );
  };
  const go = (e: FormEvent) => { e.preventDefault(); if (name.trim() && !busy) onGo(); };
  return (
    <main className="screen"><div className="mid">
      <div className="mascots" aria-hidden="true">
        <img src="/art/m1.png" alt="" /><img src="/art/m2.png" alt="" style={{ animationDelay: '-.4s' }} /><img src="/art/m3.png" alt="" style={{ animationDelay: '-.8s' }} />
      </div>
      <h1 className="logo"><span className="a">Fun</span><span className="b">Bit</span></h1>
      {invite && <p className="px invite"><strong>{invite.host}</strong> invited you to party <strong className="pf">{invite.code}</strong></p>}
      <form className="px panel namebox" onSubmit={go}>
        <div className="dress">
          <div className="dl">
            <div className="px stage"><Avatar look={look} bob /></div>
            <button type="button" className="px btn small sky" onClick={() => onLook(randomLook())}><span><Icon name="dice" /></span><span>Randomize</span></button>
          </div>
          <div className="dr">
            {wear(3, 'Hat', HAT_NAMES)}
            {wear(0, 'Body', BODY_NAMES)}
            <div className="sws" role="group" aria-label="Color">
              {Object.entries(ART.colors).map(([key, [face, side]]) => {
                const on = look[1] === key;
                return (
                  <button key={key} type="button" className={'px sw' + (on ? ' on' : '')} style={{ '--face': face, '--side': side } as CSSProperties}
                    aria-label={key[0]!.toUpperCase() + key.slice(1)} aria-pressed={on} onClick={() => swap(1, key)}>
                    {on && <span><Icon name="check" /></span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="field">
          <label htmlFor="player-name"><span>Your name</span><span>{name.length}/{NAME_MAX}</span></label>
          <span className="px inp"><input id="player-name" type="text" maxLength={NAME_MAX} autoComplete="off" placeholder="Type a silly name" value={name} onChange={(e) => onName(e.target.value.slice(0, NAME_MAX))} /></span>
        </div>
        {error && <p className="err" role="alert"><Icon name="alert" /><span>{error}</span></p>}
        <button type="submit" className="px btn big" disabled={!name.trim() || busy}><span>{invite ? 'Join the party!' : "Let's go!"}</span></button>
      </form>
    </div></main>
  );
}

export function ChooseScreen({ name, look, notice, startCode, startError, busy, onBack, onHost, onJoin }: {
  name: string; look: Look; notice: string; startCode: string; startError: string; busy: boolean;
  onBack: () => void; onHost: () => void;
  /** Resolves to an error text, or nothing when it worked. */
  onJoin: (code: string) => Promise<string | void>;
}) {
  const [open, setOpen] = useState(!!startCode);
  const [code, setCode] = useState(startCode);
  const [err, setErr] = useState(startError);
  const knock = async (e: FormEvent) => {
    e.preventDefault();
    if (code.length === CODE_LENGTH && !busy) setErr((await onJoin(code)) || '');
  };
  return (
    <main className="screen"><div className="mid">
      <div className="hello">
        <Avatar look={look} bob />
        <div className="px say"><h1 className="pf">Hi, {name}!</h1><p>Your party or theirs?</p><button type="button" className="link" onClick={onBack}>Change name or avatar</button></div>
      </div>
      {notice && <p className="px oops" role="alert"><Icon name="alert" /><span>{notice}</span></p>}
      <div className="duo">
        <section className="px panel choice">
          <div className="shot"><img src="/art/host.png" alt="A crowned blob grinning on a stage between two giant speakers" /></div>
          <h2 className="pf">Host a party</h2>
          <div className="body">
            <p>You get the crown, the code and all the power.</p>
            <button type="button" className="px btn" disabled={busy} onClick={onHost}><span><Icon name="crown" /></span><span>Host a party</span></button>
          </div>
        </section>
        <section className="px panel choice">
          <div className="shot"><img src="/art/join.png" alt="A small creature rushing to an open door with a present" /></div>
          <h2 className="pf">Join a party</h2>
          {open ? (
            <form className="body" onSubmit={knock}>
              <label className="lab" htmlFor="party-code" style={{ margin: 0 }}><span>Party code</span><span>Example: X7K2P</span></label>
              <div className={'code' + (err ? ' bad' : '')}>
                <input id="party-code" type="text" maxLength={CODE_LENGTH} autoComplete="off" autoCapitalize="characters" spellCheck={false} autoFocus
                  aria-invalid={!!err} aria-describedby="code-error" value={code}
                  onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)); setErr(''); }} />
                <div className="cells" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => <span key={i} className={'px cell pf' + (i === code.length ? ' now' : '')}>{code[i] ?? ''}<i /></span>)}
                </div>
              </div>
              <div id="code-error" aria-live="polite">{err && <p className="err"><Icon name="alert" /><span>{err}</span></p>}</div>
              <div className="row">
                <button type="button" className="px btn plain" onClick={() => { setOpen(false); setCode(''); setErr(''); }}><span>Back</span></button>
                <button type="submit" className="px btn mint" disabled={code.length < CODE_LENGTH || busy}><span>Let me in!</span></button>
              </div>
            </form>
          ) : (
            <div className="body">
              <p>Got a code from a friend? Knock on the door. Bring snacks.</p>
              <button type="button" className="px btn mint" onClick={() => setOpen(true)}><span><Icon name="door" /></span><span>Join a party</span></button>
            </div>
          )}
        </section>
      </div>
    </div></main>
  );
}
