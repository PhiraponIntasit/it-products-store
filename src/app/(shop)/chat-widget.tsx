'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { chatAskStaff, chatEnd, chatSend } from '@/server/actions/chat';
import { ASK_STAFF, linkParts, QUICK_REPLIES } from '@/lib/chat';
import type { ChatHistoryItem, ChatMsg, CustomerChat } from '@/server/chat';
import css from './chat.module.css';

// Storefront chat: a button in the corner that opens a conversation with the shop. Signed-in customers only —
// a visitor gets sign-in / sign-up links that come back to the same page with the chat open (?chat=1).
// New messages arrive by polling /api/chat — every few seconds while open, slowly while minimised (for the unread dot).

const OPEN_MS = 3000, CLOSED_MS = 15000, MAX = 1000;
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
const dayOf = (iso: string) => new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
type View = { kind: 'chat' } | { kind: 'history'; items: ChatHistoryItem[] | null } | { kind: 'past'; at: string; messages: ChatMsg[] };

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<CustomerChat | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const [view, setView] = useState<View>({ kind: 'chat' });
  const thread = useRef<string | null>(null), last = useRef(0), openRef = useRef(false), box = useRef<HTMLDivElement>(null), input = useRef<HTMLTextAreaElement>(null);
  openRef.current = open;
  const [back, setBack] = useState(encodeURIComponent('/?chat=1'));
  const path = usePathname();

  const poll = useCallback(async (reset = false) => {
    try {
      const r = await fetch(`/api/chat?after=${reset ? 0 : last.current}`, { cache: 'no-store' });
      if (!r.ok) return;
      let d: CustomerChat = await r.json();
      // A new conversation replaced the one on screen (the old one was closed): start the list over.
      if (!reset && (d.thread?.id ?? null) !== thread.current) {
        const again = await fetch('/api/chat?after=0', { cache: 'no-store' });
        if (!again.ok) return;
        d = await again.json(); reset = true;
      }
      thread.current = d.thread?.id ?? null;
      setState(d);
      if (reset) { setMsgs(d.messages); last.current = d.messages.at(-1)?.id ?? 0; return; }
      if (d.messages.length) {
        last.current = d.messages[d.messages.length - 1].id;
        // drop a just-sent message's temporary copy once the real one is here
        setMsgs(m => [...m.filter(y => y.id > 0 || !d.messages.some(x => x.role === 'customer' && x.text === y.text)), ...d.messages.filter(x => !m.some(y => y.id === x.id))]);
        if (!openRef.current) setUnread(n => n + d.messages.filter(x => x.role !== 'customer').length);
      }
    } catch { /* offline for a moment — the next poll retries */ }
  }, []);

  // On every page change (sign-in brings the visitor back to a new page while this layout stays mounted): reload the
  // state, and open straight away when the link says so (?chat=1, from an email or the sign-in link).
  useEffect(() => {
    poll(true);
    if (new URLSearchParams(location.search).get('chat') === '1') setOpen(true);
  }, [poll, path]);

  useEffect(() => {
    if (!open && (!state?.thread || state.thread.status === 'closed')) return; // nothing to watch while minimised without a live conversation
    const t = setInterval(() => poll(), open ? OPEN_MS : CLOSED_MS);
    return () => clearInterval(t);
  }, [open, state?.thread?.status, poll]);

  useEffect(() => {
    if (!open) return;
    setUnread(0);
    setTimeout(() => input.current?.focus(), 50);
    // Where sign-in should bring the visitor back to: this page, with the chat open.
    const u = new URL(location.href); u.searchParams.set('chat', '1');
    setBack(encodeURIComponent(u.pathname + u.search));
  }, [open]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [msgs.length, open, sending]);

  // The message shows at once and the box clears; the server answers (the assistant may take a few seconds) behind a
  // "typing" line. A temporary negative id marks it until the real message arrives with the next poll.
  const send = async (preset?: string) => {
    const t = (preset ?? text).trim();
    if (!t || sending) return;
    const temp = -Date.now();
    setSending(true); setError('');
    if (!preset) setText('');
    setMsgs(m => [...m, { id: temp, role: 'customer', text: t, by: '', at: new Date().toISOString() }]);
    const r = await chatSend(t).catch(() => ({ ok: false as const, error: 'ส่งไม่สำเร็จ กรุณาลองใหม่' }));
    if (!r.ok) {
      setMsgs(m => m.filter(x => x.id !== temp));
      if (!preset) setText(cur => cur || t); // give the text back unless something new was typed meanwhile
      setError(r.error); setSending(false); return;
    }
    await poll();
    setMsgs(m => m.filter(x => x.id !== temp));
    setSending(false);
  };
  const askStaff = async () => {
    if (sending) return;
    setSending(true); setError('');
    const r = await chatAskStaff();
    setSending(false);
    if (!r.ok) { setError(r.error); return; }
    await poll();
  };
  const end = async () => {
    if (!confirm('จบการสนทนานี้? แชทนี้จะย้ายไปอยู่ในประวัติการแชท')) return;
    await chatEnd();
    await poll(true); // the window starts fresh; the ended chat is in the history
  };
  const showHistory = async () => {
    setView({ kind: 'history', items: null });
    const r = await fetch('/api/chat?history=1', { cache: 'no-store' }).catch(() => null);
    setView({ kind: 'history', items: r?.ok ? (await r.json()).threads : [] });
  };
  const showPast = async (id: string) => {
    const r = await fetch(`/api/chat?past=${encodeURIComponent(id)}`, { cache: 'no-store' }).catch(() => null);
    if (r?.ok) { const d = await r.json(); setView({ kind: 'past', at: d.at, messages: d.messages }); }
  };
  const renderMsgs = (list: ChatMsg[]) => list.map(m => m.role === 'system'
    ? <p key={m.id} className={css.sys}>{m.text}</p>
    : (
      <div key={m.id} className={`${css.row} ${m.role === 'customer' ? css.me : ''}`} data-role={m.role} data-pending={m.id < 0 || undefined}>
        <div className={css.bubble}>
          {m.role !== 'customer' && <span className={css.who}>{m.role === 'bot' ? 'ผู้ช่วยอัตโนมัติ' : m.by || 'พนักงาน'}</span>}
          <span className={css.text}>{m.role === 'customer' ? m.text : linkParts(m.text).map((p, i) => p.href
            ? <Link key={i} href={p.href} target={p.href.startsWith('http') ? '_blank' : undefined} rel="noopener">{p.text}</Link>
            : <span key={i}>{p.text}</span>)}</span>
          <span className={css.time}>{timeOf(m.at)}</span>
        </div>
      </div>
    ));

  const th = state?.thread;
  const botAnswers = !th || th.status === 'bot' || th.status === 'closed';
  const status = state && !state.signedIn ? 'สำหรับสมาชิก' : !th || th.status === 'closed' || th.status === 'bot' ? 'ผู้ช่วยอัตโนมัติ · ตอบทันที' : th.status === 'open' ? `${th.staff || 'พนักงาน'} กำลังดูแลคุณ` : th.status === 'waiting' ? 'รอพนักงานตอบ…' : th.statusLabel;

  return (
    <>
      <button className={css.fab} onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls="shop-chat" aria-label={open ? 'ปิดหน้าต่างแชท' : `แชทกับร้าน${unread ? ` · ข้อความใหม่ ${unread}` : ''}`}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5z" />}
        </svg>
        <span className={css.fabText}>{open ? 'ปิด' : 'แชทกับเรา'}</span>
        {!open && unread > 0 && <span className={`${css.dot} tnum`} aria-hidden>{unread}</span>}
      </button>

      {open && (
        <section id="shop-chat" className={css.panel} role="dialog" aria-label="แชทกับร้าน">
          <header className={css.head}>
            <div>
              <strong>แชทกับ COREPICK</strong>
              <span className={css.sub} data-testid="chat-status">{status}</span>
            </div>
            <div className={css.headBtns}>
              {view.kind !== 'chat'
                ? <button className={css.linkBtn} onClick={() => setView({ kind: 'chat' })}>← กลับไปแชท</button>
                : <>
                  {!!state?.history && <button className={css.linkBtn} onClick={showHistory}>ประวัติ ({state.history})</button>}
                  {th && th.status !== 'closed' && <button className={css.linkBtn} onClick={end}>จบการสนทนา</button>}
                </>}
              <button className={css.x} onClick={() => setOpen(false)} aria-label="ย่อหน้าต่างแชท">×</button>
            </div>
          </header>

          {view.kind === 'history' ? (
            <div className={css.body} aria-label="ประวัติการแชท">
              <p className={css.sys}>ประวัติการแชท</p>
              {view.items === null ? <p className={css.sys}>กำลังโหลด…</p>
                : !view.items.length ? <p className={css.sys}>ยังไม่มีแชทที่จบแล้ว</p>
                : view.items.map(h => (
                  <button key={h.id} type="button" className={css.histItem} onClick={() => showPast(h.id)}>
                    <span className={css.histDate}>{dayOf(h.at)} · {timeOf(h.at)} · {h.count} ข้อความ</span>
                    <span className={css.histText}>{h.first || '(ไม่มีข้อความจากคุณ)'}</span>
                  </button>
                ))}
            </div>
          ) : view.kind === 'past' ? (
            <div className={css.body} aria-label="แชทย้อนหลัง">
              <p className={css.sys}>แชทเมื่อ {dayOf(view.at)} · อ่านอย่างเดียว</p>
              {renderMsgs(view.messages)}
              <button type="button" className={css.linkBtn} style={{ alignSelf: 'center' }} onClick={showHistory}>← กลับไปประวัติการแชท</button>
            </div>
          ) : (
          <div className={css.body} ref={box} aria-live="polite">
            {!msgs.length && state?.ended && (
              <p className={css.sys} data-testid="chat-ended">{state.ended.note} · <button type="button" className={css.linkBtn} onClick={() => showPast(state.ended!.id)}>ดูแชทนี้ย้อนหลัง</button></p>
            )}
            {!msgs.length && (
              <p className={css.hello}>สวัสดีครับ{state?.name ? ` คุณ${state.name.split(' ')[0]}` : ''} 👋 ผู้ช่วยอัตโนมัติตอบเรื่องคำสั่งซื้อ เคลม ค่าส่ง จัดสเปค และค้นหาสินค้าได้ทันที เลือกหัวข้อด้านล่างหรือพิมพ์ถามได้เลย ถ้าต้องการพนักงาน กด “คุยกับพนักงาน”</p>
            )}
            {renderMsgs(msgs)}
            {sending && botAnswers && <p className={css.typing} role="status">ผู้ช่วยกำลังพิมพ์<span aria-hidden>…</span></p>}
          </div>
          )}

          {view.kind !== 'chat' ? null : state && !state.signedIn ? (
            <div className={css.gate}>
              <p>เข้าสู่ระบบเพื่อแชทกับร้าน พนักงานจะได้ดูคำสั่งซื้อและเคลมของคุณได้ทันที</p>
              <div className={css.gateBtns}>
                <Link href={`/account/login?next=${back}`} className="btn btn-primary">เข้าสู่ระบบ</Link>
                <Link href={`/account/register?next=${back}`} className="btn btn-secondary">สมัครสมาชิก</Link>
              </div>
            </div>
          ) : (<>
          {(!th || th.status === 'bot' || th.status === 'closed') && (
            <div className={css.quick} role="group" aria-label="หัวข้อที่ถามบ่อย">
              <button type="button" className={`chip sm ${css.staffChip}`} disabled={sending} onClick={askStaff}>{ASK_STAFF}</button>
              {QUICK_REPLIES.map(q => <button key={q} type="button" className="chip sm" disabled={sending} onClick={() => send(q)}>{q}</button>)}
            </div>
          )}
          {error && <p className={css.err} role="alert">{error}</p>}
          <form className={css.compose} onSubmit={e => { e.preventDefault(); send(); }}>
            <textarea ref={input} className="input" rows={2} value={text} maxLength={MAX} placeholder="พิมพ์ข้อความ…" aria-label="ข้อความ"
              onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            <button className="btn btn-primary" aria-label="ส่งข้อความ" disabled={sending || !text.trim()}>ส่ง</button>
          </form>
          </>)}
        </section>
      )}
    </>
  );
}
