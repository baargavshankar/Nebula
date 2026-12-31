import { onBackButtonPress } from '@tauri-apps/api/app';
import '@fontsource-variable/geist';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUp, Camera, Crosshair, GraduationCap, MessageSquareText, Mic, Orbit, Pencil, PersonStanding, Play, Plus, Settings2, Square, Trash2, X } from 'lucide-react';
import { MAIN, type Chats } from '../lib/chats';
import { onNativePhone } from '../lib/phone';
import { allowPilot } from '../lib/pilot';
import { lessons, unlearn, type Lesson } from '../lib/teach';
import { NebulaAxon } from './NebulaAxon';

/**
 * The phone's face: the approved Nebula axon core full-screen (NebulaAxon —
 * smoky labelled clusters around a centred core, drag to rotate, tap to talk),
 * the reply card and Ask Nebula dock in thumb reach. Everything else (chat,
 * activity, the PC's vitals) waits in a bottom sheet.
 * Only the layout lives here: UltronPage keeps the brain, voice and state for PC and phone.
 */
type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';
type Line = { role: 'user' | 'ultron' | 'system'; text: string };
export type Sheet = 'chat' | 'activity' | 'pc';

const IDEAS = ['Plan my day', 'What’s in the news today?', 'Explain something new to me'];

/** Android's back button closes the top layer (settings, sheet, camera) before leaving the app. */
export function useBack(open: boolean, closeTop: () => void) {
  const close = useRef(closeTop);
  close.current = closeTop;
  useEffect(() => {
    if (!open || !onNativePhone()) return; // nothing to close: Android leaves the app as usual
    const listener = onBackButtonPress(() => close.current());
    return () => void listener.then((l) => l.unregister()).catch(() => undefined);
  }, [open]);
}

const TEACH = 'Let me teach you to ';

/** What you taught Ultron, with every step it will do. Nothing to show: nothing on the screen. */
/** Can Pilot run on this phone: too old, not allowed yet, or ready. */
export type PilotCard = 'old' | 'off' | 'ready';

function Lessons({ onRun }: { onRun: (name: string) => void }) {
  const [list, setList] = useState<Lesson[]>([]);
  const load = () => void lessons().then(setList);
  useEffect(load, []);
  if (!list.length) return null;
  return (
    <div className="ph-lessons">
      <h3>Tasks you taught me</h3>
      {list.map((l) => (
        <details key={l.name}>
          <summary>{l.name}</summary>
          <ol>{l.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          <div className="ph-give">
            <button onClick={() => onRun(l.name)}><Play size={16} aria-hidden /> Do it</button>
            <button onClick={() => window.confirm(`Forget “${l.name}”?`) && void unlearn(l.name).then(load)}><Trash2 size={16} aria-hidden /> Forget</button>
          </div>
        </details>
      ))}
    </div>
  );
}

/** Pick, start, rename and delete a saved chat. */
export function ChatBar(p: {
  linked: boolean;
  chats: Chats;
  onChat: (id: string) => void;
  onNewChat: () => void;
  onRenameChat: (id: string, title: string) => void;
  onDeleteChat: (id: string) => void;
}) {
  const { open, list } = p.chats;
  const title = list.find((c) => c.id === open)?.title || 'New chat';
  const rename = () => {
    const name = window.prompt('Name of this chat', title);
    if (name?.trim()) p.onRenameChat(open, name);
  };
  const remove = () => {
    const pc = open === MAIN && p.linked ? ' Your PC keeps its copy.' : '';
    if (window.confirm(`Delete “${title}”? This can’t be undone.${pc}`)) p.onDeleteChat(open);
  };
  return (
    <div className="ph-chats">
      <select value={open} onChange={(e) => p.onChat(e.target.value)} aria-label="Saved chats">
        {list.map((c) => <option key={c.id} value={c.id}>{c.title || 'New chat'}</option>)}
      </select>
      <button className="ph-ico" onClick={rename} aria-label="Rename this chat"><Pencil size={20} /></button>
      <button className="ph-ico" onClick={remove} aria-label="Delete this chat"><Trash2 size={20} /></button>
      <button className="ph-ico" onClick={p.onNewChat} aria-label="New chat"><Plus size={22} /></button>
    </div>
  );
}

export function PhoneHud(p: Parameters<typeof ChatBar>[0] & {
  phase: Phase;
  local: boolean; // Gemma, on this phone, is answering
  log: Line[];
  heard: string;
  callMe: string;
  look: 'orb' | 'humanoid';
  waking: boolean; // the humanoid is loading
  update: boolean; // a new version is out: a dot on Settings
  vision: boolean;
  pilot: boolean;
  confirm: boolean; // a reply waits for your yes
  onPilot: () => void;
  draft: string;
  orb: ReactNode;
  activity: ReactNode;
  pc: ReactNode;
  sheet: Sheet | null;
  onSheet: (s: Sheet | null) => void;
  onLook: () => void;
  onVision: () => void;
  onSettings: () => void;
  onCore: () => void;
  onDraft: (s: string) => void;
  onAsk: (s: string) => void;
}) {
  const { phase, log } = p;
  const native = onNativePhone(); // Pilot, lessons and the humanoid need the Android app
  const chatRef = useRef<HTMLDivElement>(null);
  const [talked, setTalked] = useState(false); // since opening: old history isn't a headline
  useEffect(() => {
    if (phase === 'thinking' || phase === 'speaking') setTalked(true); // an instant answer never thinks
  }, [phase]);
  useEffect(() => {
    if (p.sheet === 'chat') chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight });
  }, [p.sheet, log]);

  const last = log[log.length - 1];
  const reply = [...log].reverse().find((l) => l.role === 'ultron' && l.text)?.text ?? '';
  const asked = [...log].reverse().find((l) => l.role === 'user')?.text ?? '';
  const waiting = phase === 'thinking' && !(last?.role === 'ultron' && last.text);
  const state = { idle: 'Tap the core to talk', listening: 'Listening', thinking: p.local ? 'Thinking on this phone. The first answer takes the longest.' : 'Thinking', speaking: 'Speaking' }[phase];
  const pill = { idle: '● STANDING BY', listening: '● LISTENING', thinking: '● THINKING', speaking: '● SPEAKING' }[phase];
  // The card's headline: the approved "Online and listening." at rest, the
  // live line (heard / asked / reply) once a conversation is under way.
  const cardHead = p.heard || (phase === 'listening' ? 'Listening — say “Hey Nebula”.'
    : waiting ? asked : talked && reply ? reply
    : p.vision ? '' : `Online and listening${p.callMe ? `, ${p.callMe}` : ''}.`);
  const cardSize = cardHead.length < 70 ? 'l' : cardHead.length < 190 ? 'm' : 's';
  const busy = phase === 'thinking' || phase === 'speaking';
  const typed = !!p.draft.trim();
  const note = last?.role === 'system' ? last.text : p.waking ? 'The humanoid is loading. It needs the internet for that.' : '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!typed) return;
    p.onAsk(p.draft.trim());
    p.onDraft('');
    (document.activeElement as HTMLElement | null)?.blur(); // keyboard away: the answer needs the room
  };

  return (
    <div className={`ph ${p.vision ? 'ph-seeing' : ''}`}>
      <style>{CSS}</style>
      <div className="ph-aura" aria-hidden />

      {/* Approved axon home, full-bleed behind the chrome. Drag rotates it
          around its centred core; a tap pulses it and starts/stops listening.
          The old orb canvas stays mounted (hidden): UltronPage's voice loop
          draws to it, and unmounting it would stop voice detection. */}
      {p.look === 'orb' && !p.vision && <NebulaAxon phase={phase} onTap={p.onCore} />}
      <div className="ph-orb-hidden" aria-hidden>{p.orb}</div>

      <header className="ph-top">
        <div className="ph-id">
          <b>NEBULA</b>
          <span className={p.linked ? 'on' : ''}>{p.linked ? 'Linked to your PC' : native ? 'standalone on this phone' : 'Not linked'}</span>
        </div>
        <div className="ph-top-right">
          <div className={`ph-pill ph-pill-${phase}`} role="status">{pill}</div>
          <div className="ph-top-icons">
            {native && (
              <button className="ph-ico" onClick={p.onLook} aria-label={p.look === 'orb' ? 'Show the humanoid' : 'Show the Nebula brain'}>
                {p.look === 'orb' ? <PersonStanding size={20} /> : <Orbit size={20} />}
              </button>
            )}
            <button className="ph-ico" onClick={() => p.onSheet('chat')} aria-label="Chat and activity">
              <MessageSquareText size={20} />
            </button>
            <button className={`ph-ico ${p.update ? 'ph-dot' : ''}`} onClick={p.onSettings} aria-label={p.update ? 'Settings, an update is ready' : 'Settings'}>
              <Settings2 size={20} />
            </button>
          </div>
        </div>
      </header>

      {!p.vision && p.look === 'orb' && <p className="ph-hint">Drag to rotate · Tap core to pulse</p>}

      {!talked && !p.vision && (
        <div className="ph-ideas">
          <button onClick={p.onVision}><Camera size={16} aria-hidden /> Ask about what you see</button>
          {native && <button onClick={p.onPilot}><Crosshair size={16} aria-hidden /> Pilot: I use your phone for you</button>}
          {native && <button onClick={() => (p.onDraft(TEACH), document.getElementById('ph-input')?.focus())}><GraduationCap size={16} aria-hidden /> Teach me a task</button>}
          {IDEAS.map((i) => <button key={i} onClick={() => p.onAsk(i)}>{i}</button>)}
        </div>
      )}

      <div className="ph-spacer" aria-hidden />

      {p.confirm && !p.vision && (
        <div className="ph-confirm">
          <button className="on" onClick={() => p.onAsk('Send it')}>Send it</button>
          <button onClick={() => p.onAsk('Don’t send')}>Don’t send</button>
        </div>
      )}

      {(cardHead || note) && (
        <section className="ph-say" aria-live="polite">
          <p className="ph-eyebrow">NEBULA</p>
          {cardHead && <p className={`ph-head ph-${cardSize} ${waiting ? 'ph-wait' : ''}`}>{cardHead}</p>}
          {phase === 'thinking' && <p className="ph-state">{state}</p>}
          {note && <p className="ph-note" role="status">{note}</p>}
        </section>
      )}

      <form className={`ph-dock ph-dock-${phase}`} onSubmit={submit}>
        <button type="button" className={`ph-ico ${p.vision ? 'on' : ''}`} onClick={p.onVision} aria-pressed={p.vision} aria-label={p.vision ? 'Close the camera' : 'Open the camera'}>
          <Camera size={22} />
        </button>
        {native && (
          <button type="button" className={`ph-ico ${p.pilot ? 'on' : ''}`} onClick={p.onPilot} aria-pressed={p.pilot} aria-label={p.pilot ? 'Switch Pilot off' : 'Switch Pilot on'}>
            <Crosshair size={22} />
          </button>
        )}
        <label className="sr-only" htmlFor="ph-input">Message Nebula</label>
        <input id="ph-input" value={p.draft} onChange={(e) => p.onDraft(e.target.value)} placeholder={p.pilot ? 'What should I do?' : p.vision ? 'Ask about this' : 'Ask Nebula'} autoComplete="off" enterKeyHint="send" />
        {typed ? (
          <button type="submit" className="ph-go" aria-label="Send"><ArrowUp size={24} /></button>
        ) : (
          <button type="button" className="ph-go" onClick={p.onCore} aria-label={busy ? 'Stop' : phase === 'listening' ? 'Stop listening' : 'Talk'}>
            {busy ? <Square size={18} fill="currentColor" /> : phase === 'listening' ? <span className="ph-bars" aria-hidden><i /><i /><i /><i /></span> : <Mic size={24} />}
          </button>
        )}
      </form>

      {p.sheet && (
        <div className="ph-scrim" onClick={() => p.onSheet(null)}>
          <section className="ph-sheet" role="dialog" aria-label="Chat and activity" onClick={(e) => e.stopPropagation()}>
            <header>
              <div className="ph-tabs" role="tablist">
                {(['chat', 'activity', 'pc'] as const).map((t) => (
                  <button key={t} role="tab" aria-selected={p.sheet === t} onClick={() => p.onSheet(t)}>
                    {{ chat: 'Chat', activity: 'Activity', pc: 'My PC' }[t]}
                  </button>
                ))}
              </div>
              <button className="ph-ico" onClick={() => p.onSheet(null)} aria-label="Close"><X size={22} /></button>
            </header>
            {p.sheet === 'chat' && <ChatBar {...p} />}
            <div className="ph-body" ref={chatRef} role="tabpanel">
              {p.sheet === 'chat' &&
                (log.length ? (
                  log.map((l, i) => <p key={i} className={`ph-msg ph-${l.role}`}>{l.text || '···'}</p>)
                ) : (
                  <p className="ph-empty">Your chats with Nebula show up here.</p>
                ))}
              {p.sheet === 'activity' && p.activity}
              {p.sheet === 'pc' && p.pc}
            </div>
          </section>
        </div>
      )}

    </div>
  );
}

/** What the tip banner says under it when you tap Pilot, and its button. */
export function PilotAbout({ state, onRun }: { state: PilotCard; onRun: (task: string) => void }) {
  if (state === 'old') return <p>Pilot needs Android 11 or newer.</p>;
  if (state === 'off')
    return (
      <div className="ph-about">
        <p>To use Pilot, allow it once: in Android’s Accessibility settings, open <b>Nebula Pilot</b> and switch it on. Then come back here.</p>
        <p>Already on, or does Android say it’s malfunctioning? Switch it off and on again.</p>
        <p>Is it greyed out? Open Nebula’s App info in Android settings, tap the three dots, then “Allow restricted settings”.</p>
      </div>
    );
  return (
    <div className="ph-about">
      <p>Pilot sends the words on your screen to the AI you chose. It asks before it sends, buys or deletes, never types passwords, and stays out of banking apps. Stop it with STOP.</p>
      <Lessons onRun={onRun} />
    </div>
  );
}
export function PilotButton({ state, onStart }: { state: PilotCard; onStart: () => void }) {
  if (state === 'old') return null;
  return state === 'off' ? (
    <button className="ph-start" onClick={() => void allowPilot()}>Open Android settings</button>
  ) : (
    <button className="ph-start" onClick={onStart}>Start Pilot</button>
  );
}

const CSS = `
.jv-phone{--text:#eaf6fd;--muted:#9fc3d8;--glass:rgba(4,24,42,.62);--edge:rgba(255,255,255,.13);--warm:#7a5cff;--spring:cubic-bezier(.2,.9,.25,1.15);
  background:#02040c;font-family:"Geist Variable",Roboto,system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
.jv-phone .jv-splash .jv-brand{font:300 30px/1 "Geist Variable",sans-serif;letter-spacing:.34em;margin-right:-.34em}
.jv-phone .jv-splash .jv-sub{font-family:"Geist Variable",sans-serif}
.jv-phone button:active{opacity:.65}
.jv-phone .jv-grid{display:none}
.ph{position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;
  padding:max(env(safe-area-inset-top),30px) 0 max(env(safe-area-inset-bottom),14px)}
.ph .na{position:absolute;inset:0;z-index:0}
.ph-orb-hidden{position:absolute;width:4px;height:4px;overflow:hidden;opacity:0;pointer-events:none}
.ph-spacer{flex:1 1 auto;min-height:0;pointer-events:none}
.ph-hint{flex:none;margin:4px 0 0;text-align:center;font-size:13px;letter-spacing:.02em;color:rgba(160,195,220,.62);text-shadow:0 1px 8px #000;pointer-events:none}
.ph>*{position:relative}
.ph-aura{position:absolute!important;inset:0;z-index:-1;pointer-events:none;overflow:hidden;transition:opacity .8s;opacity:.55}
.ph-aura::before,.ph-aura::after{content:"";position:absolute;width:130vw;height:62vh;left:-15vw;bottom:-34vh;border-radius:50%;will-change:transform;
  background:radial-gradient(closest-side,color-mix(in srgb,var(--acc) 62%,transparent),transparent);animation:ph-drift 13s ease-in-out infinite alternate}
.ph-aura::after{width:90vw;height:44vh;left:35vw;bottom:-26vh;background:radial-gradient(closest-side,color-mix(in srgb,var(--warm) 42%,transparent),transparent);animation:ph-drift 9s ease-in-out infinite alternate-reverse}
.jv-listening .ph-aura,.jv-speaking .ph-aura{opacity:1}
.jv-thinking .ph-aura{opacity:.85}
.jv-thinking .ph-aura::before,.jv-thinking .ph-aura::after{animation-duration:2.4s}
@keyframes ph-drift{from{transform:translate3d(-7%,4%,0) scale(1)}to{transform:translate3d(9%,-7%,0) scale(1.12)}}
.jv-look-humanoid .ph-aura{opacity:.35}
.ph-top{display:flex;align-items:flex-start;gap:8px;padding:6px 14px 0 20px;text-shadow:0 2px 18px #000}
.ph-id{flex:1;min-width:0}
.ph-id b{display:block;font-weight:700;font-size:19px;letter-spacing:.42em;color:#eaf6ff}
.ph-id span{display:block;margin-top:4px;font-size:13px;color:#93b7cc}
.ph-id span.on{color:#a7ffb5}
.ph-top-right{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:0}
.ph-pill{border:1px solid rgba(160,220,255,.55);border-radius:999px;padding:6px 13px;font-size:10.5px;letter-spacing:.2em;color:#d8f2ff;background:rgba(10,24,44,.34);backdrop-filter:blur(10px);white-space:nowrap}
.ph-pill-listening{border-color:rgba(140,255,180,.75);color:#c9ffd8}
.ph-pill-thinking{border-color:rgba(205,180,255,.75);color:#e6dcff}
.ph-top-icons{display:flex;align-items:center}
.ph-top-icons .ph-ico{width:42px;height:42px}
.ph-ico{flex:none;display:grid;place-items:center;width:48px;height:48px;padding:0;border:0;border-radius:50%;background:none;color:var(--text);transition:background .2s,opacity .12s}
.ph-ico.on{background:var(--text);color:#1a0505}
.ph-dot{position:relative}.ph-dot::after{content:"";position:absolute;top:10px;right:10px;width:9px;height:9px;border-radius:50%;background:color-mix(in srgb,var(--acc) 60%,var(--warm));box-shadow:0 0 0 2px #030b16}
.jv-look-humanoid .ph::after{content:"";position:absolute;inset:auto 0 0;height:52%;z-index:-1;background:linear-gradient(transparent,rgba(5,1,2,.92) 62%);pointer-events:none}
.ph-say{flex:none;min-height:0;display:flex;flex-direction:column;align-items:flex-start;margin:0 14px 10px;padding:14px 20px 16px;text-align:left;border-radius:20px;
  background:linear-gradient(100deg,rgba(30,32,96,.88),rgba(52,34,128,.88));border:1px solid rgba(190,215,255,.45);backdrop-filter:blur(14px);box-shadow:0 14px 36px rgba(0,0,0,.42)}
.ph-eyebrow{margin:0;font-size:11px;font-weight:700;letter-spacing:.34em;color:#a7ffb5}
.ph-state{margin:8px 0 0;font-size:13px;color:#b9d4ea}
.ph-head{margin:6px 0 0;min-height:0;overflow-y:auto;overflow-wrap:anywhere;font-weight:700;letter-spacing:-.01em;color:#eaf6ff;scrollbar-width:none;animation:ph-up .5s var(--spring)}
.ph-l{font-size:24px;line-height:1.2}.ph-m{font-size:19px;line-height:1.32}.ph-s{max-height:26dvh;font-size:16px;line-height:1.45;font-weight:500;letter-spacing:0;text-wrap:pretty}
.ph-wait{background:linear-gradient(100deg,rgba(255,243,240,.62) 35%,#fff 50%,rgba(255,243,240,.62) 65%) 0/260% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:ph-shine 1.7s linear infinite}
@keyframes ph-shine{from{background-position:130% 0}to{background-position:-30% 0}}
@keyframes ph-up{from{opacity:0;transform:translateY(14px)}}
.ph-note{margin:10px 0 0;font-size:13.5px;line-height:1.45;color:#cfe6f5}
.ph-confirm{flex:none;display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:0 14px 10px}
.ph-confirm button{height:56px;border:1px solid var(--edge);border-radius:28px;background:var(--glass);color:var(--text);font:500 16px "Geist Variable",sans-serif}
.ph-confirm .on{border:0;color:#fff;background:linear-gradient(150deg,color-mix(in srgb,var(--acc) 78%,var(--warm)),color-mix(in srgb,var(--acc) 72%,#000))}
.ph-ideas{flex:none;display:flex;gap:8px;overflow-x:auto;padding:10px 16px 2px;scrollbar-width:none;scroll-snap-type:x proximity;scroll-padding:16px}
.ph-ideas button,.pv-asks button{flex:none;display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 15px;border:1px solid rgba(170,205,240,.32);border-radius:21px;background:rgba(4,10,24,.55);backdrop-filter:blur(10px);color:var(--text);font:400 13.5px "Geist Variable",sans-serif;scroll-snap-align:start}
.ph-dock{flex:none;display:flex;align-items:center;gap:2px;margin:0 14px 2px;padding:5px 6px;border-radius:18px;background:rgba(4,10,24,.78);border:1px solid rgba(170,205,240,.5);backdrop-filter:blur(12px);box-shadow:0 12px 40px rgba(0,0,0,.5)}
.ph-dock::before{content:"";position:absolute;inset:-14px 6%;z-index:-1;border-radius:50px;background:linear-gradient(90deg,var(--acc),var(--warm),var(--acc)) 0/200% 100%;filter:blur(24px);opacity:.1;transition:opacity .5s;animation:ph-flow 5s linear infinite}
.ph-dock-listening::before,.ph-dock-speaking::before{opacity:.45}
.ph-dock-thinking::before{opacity:.5;animation-duration:1.4s}
@keyframes ph-flow{to{background-position:200% 0}}
.ph-dock input{flex:1;min-width:0;height:48px;padding:0 6px;border:0;background:none;color:var(--text);font:400 17px "Geist Variable",sans-serif}
.ph-dock input:focus-visible{outline:none!important}
.ph-dock:focus-within{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--acc) 70%,#fff),0 12px 40px rgba(0,0,0,.5)}
.ph-dock input::placeholder{color:var(--muted);opacity:1}
.ph-go{flex:none;display:grid;place-items:center;width:48px;height:48px;padding:0;border:0;border-radius:50%;color:#fff;background:linear-gradient(150deg,color-mix(in srgb,var(--acc) 78%,var(--warm)),color-mix(in srgb,var(--acc) 72%,#000));box-shadow:inset 0 1px 1px rgba(255,255,255,.4);transition:border-radius .35s var(--spring)}
.ph-dock-thinking .ph-go,.ph-dock-speaking .ph-go{border-radius:16px}
.ph-bars{display:flex;align-items:center;gap:4px;height:24px}
.ph-bars i{width:4px;height:100%;border-radius:2px;background:#fff;transform:scaleY(.3);animation:ph-bar .8s ease-in-out infinite alternate}
.ph-bars i:nth-child(2){animation-delay:-.5s}.ph-bars i:nth-child(3){animation-delay:-.2s}.ph-bars i:nth-child(4){animation-delay:-.7s}
@keyframes ph-bar{to{transform:scaleY(1)}}
.ph-scrim{position:absolute!important;inset:0;z-index:5;display:flex;align-items:flex-end;background:rgba(0,0,0,.6);animation:jv-fade .2s}
.ph-sheet{display:flex;flex-direction:column;width:100%;height:78dvh;border-radius:32px 32px 0 0;background:#04101f;box-shadow:inset 0 1px 0 rgba(255,255,255,.14);animation:ph-rise .42s cubic-bezier(.2,.9,.25,1)}
@keyframes ph-rise{from{transform:translateY(100%)}}
.ph-sheet>header{display:flex;align-items:center;justify-content:space-between;padding:14px 12px 10px 16px}
.ph-tabs{display:flex;padding:4px;border-radius:28px;background:rgba(255,255,255,.07)}
.ph-tabs button{min-height:48px;padding:0 17px;border:0;border-radius:24px;background:none;color:var(--muted);font:500 15px "Geist Variable",sans-serif;transition:background .25s,color .25s}
.ph-tabs button[aria-selected=true],.ph-tabs button[aria-pressed=true]{background:var(--text);color:#1a0505}
.ph-chats{flex:none;display:flex;align-items:center;gap:4px;padding:0 12px 8px 18px}
.ph-chats select{flex:1;min-width:0;height:48px;padding:0 14px;border:1px solid var(--edge);border-radius:16px;background:#0a1c30;color:var(--text);font:400 16px "Geist Variable",sans-serif;text-overflow:ellipsis}
.ph-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:10px;padding:8px 18px max(env(safe-area-inset-bottom),24px)}
.ph-msg{flex:none;margin:0;max-width:86%;font-size:16px;line-height:1.5;overflow-wrap:anywhere}
.ph-msg.ph-user{align-self:flex-end;padding:11px 16px;border-radius:22px 22px 6px 22px;background:color-mix(in srgb,var(--acc) 34%,#1c0808)}
.ph-msg.ph-ultron{align-self:flex-start;padding:4px 0}
.ph-msg.ph-system{align-self:center;text-align:center;font-size:14px;color:var(--muted)}
.ph-about{display:flex;flex-direction:column;gap:8px;width:100%}
.ph-give{display:flex;gap:8px;padding:0 16px}
.ph-give button{flex:1;height:48px;border:1px solid var(--edge);border-radius:24px;background:var(--glass);color:var(--text);font:500 15px "Geist Variable",sans-serif}
.ph-start{flex:none;height:54px;margin:0 16px;border:0;border-radius:27px;background:var(--text);color:#1a0505;font:600 17px "Geist Variable",sans-serif}
.ph-lessons{padding:0 16px}.ph-lessons h3{margin:6px 0;font:500 17px "Geist Variable",sans-serif}
.ph-lessons summary{min-height:48px;display:flex;align-items:center;font-size:16px;overflow-wrap:anywhere}.ph-lessons summary::after{content:"+";margin-left:auto;padding-left:12px;font-size:22px;color:var(--muted)}.ph-lessons details[open]>summary::after{content:"–"}
.ph-lessons ol{list-style:decimal;margin:0 0 12px;padding-left:22px;font-size:15px;line-height:1.6;color:var(--muted)}.ph-lessons .ph-give{padding:0 0 12px}.ph-lessons .ph-give button{display:inline-flex;align-items:center;justify-content:center;gap:8px}
.ph-empty{margin:auto;max-width:28ch;text-align:center;font-size:16px;line-height:1.5;color:var(--muted)}
.ph-body .jv-feed{max-height:none;gap:16px}
.ph-body .jv-feed b,.ph-body .jv-feed time,.ph-body .jv-meter span,.ph-body .jv-meter b,.ph-body dt{font-family:"Geist Variable",sans-serif;font-size:14px;letter-spacing:0;text-transform:none}
.ph-body .jv-feed b{color:var(--text)}.ph-body .jv-feed span{font-size:14px}
.ph-body .jv-meters{grid-template-columns:1fr;gap:18px}
.ph-body dl{display:grid;grid-template-columns:auto 1fr;gap:12px;margin:10px 0 0;font-size:15px}
.ph-body dt{color:var(--muted)}.ph-body dd{margin:0;text-align:right;overflow-wrap:anywhere}
.ph-seeing .na,.ph-seeing .ph-aura,.ph-seeing .ph-top,.ph-seeing .ph-hint,.ph-seeing .ph-ideas{display:none}
.ph-seeing{pointer-events:none;justify-content:flex-end}.ph-seeing>*{pointer-events:auto}
.ph-seeing .ph-say{margin:0 14px 78px;padding:16px 20px;border-radius:26px;background:rgba(4,10,24,.82);text-align:left;align-items:flex-start}
.ph-seeing .ph-head{max-width:none;font-size:18px;line-height:1.42;font-weight:400;letter-spacing:0;max-height:30dvh;text-wrap:pretty}
.ph-seeing .ph-note{margin:0;padding:0;background:none}
.jv-phone .jv-drawer{width:100%;border:0;background:#030b16;gap:22px;padding:max(env(safe-area-inset-top),36px) 20px max(env(safe-area-inset-bottom),28px)}
.jv-phone .jv-drawer h2{font:400 28px/1 "Geist Variable",sans-serif;letter-spacing:-.02em;text-transform:none;color:var(--text)}
.jv-phone .jv-drawer label,.jv-phone .jv-drawer fieldset{font-size:15px}
.jv-phone .jv-drawer legend{font-size:18px;font-weight:500;color:var(--text);margin-bottom:12px}
.jv-phone .jv-drawer select,.jv-phone .jv-drawer label>input:not([type]),.jv-phone .jv-drawer label>input[type=password]{width:100%;min-width:0;height:52px;padding:0 14px;border:1px solid var(--edge);border-radius:16px;background:#0a1c30;color:var(--text);font:400 16px "Geist Variable",sans-serif}
.jv-phone .jv-drawer .jv-icon{width:48px;height:48px;border-radius:50%;border:0;background:rgba(255,255,255,.08)}
.jv-phone .jv-drawer .jv-reset{height:52px;border-radius:26px;border-color:var(--edge);color:var(--text);font:500 15px "Geist Variable",sans-serif}
.jv-phone .pl-mode button{flex:1}
.jv-phone [role=switch]{appearance:none;flex:none;position:relative;width:56px;height:32px;margin:0;border-radius:16px;background:rgba(255,255,255,.16);transition:background .2s}
.jv-phone [role=switch]::before{content:"";position:absolute;inset:-8px}
.jv-phone [role=switch]::after{content:"";position:absolute;left:4px;top:4px;width:24px;height:24px;border-radius:50%;background:var(--text);transition:transform .2s}
.jv-phone [role=switch]:checked{background:var(--acc)}.jv-phone [role=switch]:checked::after{transform:translateX(24px)}
.jv-phone .jv-drawer .jv-go{display:flex;align-items:center;justify-content:center;gap:10px}
.jv-phone .jv-drawer details{display:flex;flex-direction:column;gap:14px;border-top:1px solid var(--edge)}
.jv-phone .jv-drawer details>*{margin-bottom:14px}.jv-phone .jv-drawer details .jv-reset{width:100%}
.jv-phone .jv-drawer summary{min-height:48px;display:flex;align-items:center;margin:0;color:var(--text)}
.jv-phone .jv-drawer summary::after{content:"+";margin-left:auto;font-size:24px;font-weight:300;color:var(--muted)}.jv-phone .jv-drawer details[open]>summary::after{content:"–"}
.jv-phone .jv-drawer .jv-hint{font-size:15px;line-height:1.45}
.jv-phone .jv-swatches{justify-content:space-between;gap:4px}
.ph-ideas::-webkit-scrollbar,.ph-head::-webkit-scrollbar,.pv-asks::-webkit-scrollbar{display:none}
@media (max-height:760px){.ph-ideas{display:none}}
@media (max-height:640px){.ph-hint{display:none}.ph-l{font-size:21px}} /* the keyboard is open */
@media (orientation:landscape) and (max-height:520px){.ph-ideas,.ph-hint{display:none}.ph-l{font-size:21px}}
@media (prefers-reduced-motion:reduce){.ph *,.ph *::before,.ph *::after{animation:none!important}.ph-wait{background:none;color:var(--text)}}
`;
