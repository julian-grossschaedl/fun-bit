'use client';
// The bar on top of a running game, and the menu behind it. Only what is needed right now is a button in the bar.
import { useState, type ReactNode } from 'react';
import { CloseButton, Dialog } from './dialogs';
import type { IconName } from './icon-data';
import { Icon } from './pixels';
import { useSound } from './sound';

/** `children` = the next step, for example "Who starts?". With `onMenu` everything else is in the menu, otherwise there are only sound and leave. */
export function GameBar({ title, children, onMenu, onSound, onLeave }: { title: string; children?: ReactNode; onMenu?: () => void; onSound: () => void; onLeave: () => void }) {
  const s = useSound();
  return (
    <header className="ph2 pl2 gbar">
      <div className="logo mini"><span className="a">Fun</span><span className="b">Bit</span></div>
      <div className="pinfo"><strong className="pf">{title}</strong></div>
      <div className="gba">
        {children}
        {onMenu ? <button type="button" className="px btn small plain" aria-label="Menu" onClick={onMenu}><span><Icon name="gear" /></span><span className="rwt">Menu</span></button> : (
          <>
            <button type="button" className="px btn small plain sq mute" aria-label="Sound settings" onClick={onSound}><span><Icon name={s.mute || !s.vol ? 'soundOff' : 'soundOn'} /></span></button>
            <button type="button" className="px btn small plain sq" aria-label="Leave the game" title="Leave the game" onClick={onLeave}><span><Icon name="door" /></span></button>
          </>
        )}
      </div>
    </header>
  );
}

export type MenuItem = { label: string; icon: IconName; onClick: () => void };
/** Everything the game host needs only now and then. "End game" asks once more. */
export function MenuDialog({ items, onEnd, onClose }: { items: (MenuItem | false | null | undefined)[]; onEnd: () => void; onClose: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <Dialog label="Menu" panel="dlg menud" onClose={onClose}>
      <div className="dh"><div className="dt"><h2 className="pf">Menu</h2></div><CloseButton onClick={onClose} /></div>
      <div className="dbody menul">
        {items.map((x) => x && <button key={x.label} type="button" className="px btn small plain" onClick={() => { onClose(); x.onClick(); }}><span><Icon name={x.icon} /></span><span>{x.label}</span></button>)}
        <button type="button" className={'px btn small ' + (sure ? 'red' : 'leave')} onClick={() => (sure ? onEnd() : setSure(true))}><span><Icon name="close" /></span><span>{sure ? 'Really end?' : 'End game'}</span></button>
      </div>
    </Dialog>
  );
}

/** The small sign above an avatar: a check when this person is done, dots while the others wait. */
export const DoneMark = ({ done, yes, no }: { done: boolean; yes: string; no: string }) => (
  <span className={'dmk' + (done ? ' ok' : '')} role="img" aria-label={done ? yes : no} title={done ? yes : no}>{done ? <Icon name="check" /> : <><i /><i /><i /></>}</span>
);
