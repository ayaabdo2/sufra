'use client';
import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { useAuth } from '@/lib/auth';
import { clock } from '@/lib/format';
import { ask, connectSocket } from '@/lib/socket';

interface Msg { id: string; senderId: string | null; senderName: string; senderRole: 'customer' | 'agent' | 'bot' | 'system'; text: string; seenBy: string[]; createdAt: string }

/**
 * MEMBER 6 — support chat over WebSockets (socket.io, path /ws/support -> Chat Service).
 * client -> server: join_ticket, send, typing, seen      server -> client: message, typing, seen, presence
 * Used by the customer's ticket page and by the agent desk.
 */
export function SupportChat({ ticketId, onSystemMessage, disabled }: { ticketId: string; onSystemMessage?: () => void; disabled?: boolean }) {
  const { user } = useAuth();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState<string | null>(null);
  const [presence, setPresence] = useState({ customerOnline: false, agentOnline: false });
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const [role, setRole] = useState<'customer' | 'agent'>('customer');
  const [error, setError] = useState('');
  const sock = useRef<Socket | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSent = useRef(0);

  useEffect(() => {
    const s = connectSocket('/ws/support');
    sock.current = s;
    s.on('connect', async () => {
      try {
        const res = await ask(s, 'join_ticket', { ticketId });
        setMsgs(res.history);
        setRole(res.role);
        setError('');
        s.emit('seen', { ticketId });
      } catch (e: any) {
        setError(e.message);
      }
    });
    s.on('message', (m: Msg) => {
      setMsgs((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]));
      setTyping(null);
      if (m.senderRole === 'system') onSystemMessage?.();
      if (document.visibilityState === 'visible') s.emit('seen', { ticketId });
    });
    s.on('typing', (t: { name: string }) => {
      setTyping(t.name);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(null), 2500);
    });
    s.on('seen', (e: { at: string }) => setSeenAt(e.at));
    s.on('presence', setPresence);
    s.on('exception', (e: any) => setError(e?.message ?? 'Chat error'));
    return () => {
      s.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketId]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, typing]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !sock.current) return;
    setText('');
    try {
      await ask(sock.current, 'send', { ticketId, text: body });
    } catch (err: any) {
      setError(err.message);
      setText(body);
    }
  }
  function onType(v: string) {
    setText(v);
    if (sock.current && Date.now() - lastTypingSent.current > 1200) {
      lastTypingSent.current = Date.now();
      sock.current.emit('typing', { ticketId });
    }
  }

  const otherOnline = role === 'agent' ? presence.customerOnline : presence.agentOnline;
  const lastMine = [...msgs].reverse().find((m) => m.senderId === user?.id);
  return (
    <div className="card flex h-[34rem] flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3 text-sm">
        <span className={`h-2.5 w-2.5 rounded-full ${otherOnline ? 'bg-molokhia live-dot' : 'bg-line'}`} />
        <span>{role === 'agent' ? (otherOnline ? 'Customer is online' : 'Customer is away') : otherOnline ? 'An agent is in the chat' : 'Waiting for an agent'}</span>
      </div>
      <div ref={list} className="flex-1 space-y-3 overflow-y-auto bg-paper/60 p-4" aria-live="polite">
        {msgs.map((m) => {
          if (m.senderRole === 'system') return <p key={m.id} className="text-center text-xs text-muted">{m.text}</p>;
          const mine = m.senderId === user?.id;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${mine ? 'rounded-br-md bg-ink text-white' : m.senderRole === 'bot' ? 'rounded-bl-md border border-dashed border-line bg-white' : 'rounded-bl-md bg-white shadow-sm'}`}>
                {!mine ? <p className="text-xs font-semibold opacity-70">{m.senderName}{m.senderRole === 'agent' ? ', support' : ''}</p> : null}
                <p>{m.text}</p>
                <p className="mt-0.5 text-right text-[11px] opacity-60">{clock(m.createdAt)}{mine && lastMine?.id === m.id && seenAt ? ', seen' : ''}</p>
              </div>
            </div>
          );
        })}
        {typing ? <p className="text-sm italic text-muted">{typing} is typing…</p> : null}
      </div>
      {error ? <p className="bg-[#fff1ef] px-4 py-2 text-sm text-tomato">{error}</p> : null}
      <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
        <input className="input" placeholder={disabled ? 'This ticket is resolved' : 'Write a message'} value={text} maxLength={500} disabled={disabled} onChange={(e) => onType(e.target.value)} aria-label="Message" />
        <button className="btn btn-primary" disabled={disabled || !text.trim()}>Send</button>
      </form>
    </div>
  );
}
