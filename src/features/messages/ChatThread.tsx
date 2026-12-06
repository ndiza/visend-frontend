import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { formatDay } from '../../shared/lib/date';
import { orderLabel } from './api';
import type { AttachedOrder, ChatMessage, Draft } from './api';
import styles from './Chat.module.css';

const REFRESH_MS = 15_000; // nouveaux messages visibles en moins d'une minute (DEC-39)

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('fr-SN', { hour: '2-digit', minute: '2-digit' });

/**
 * Discussion façon WhatsApp : bulles (les siennes à droite en vert), photos et vidéos,
 * commande jointe, accusé « Lu ». Rechargée toutes les 15 secondes.
 */
export function ChatThread({
  me,
  load,
  send,
  orders,
  orderLink,
  empty,
}: {
  /** Qui regarde : ses messages sont à droite. */
  me: 'seller' | 'admin';
  load: () => Promise<ChatMessage[]>;
  send: (draft: Draft) => Promise<ChatMessage>;
  /** Commandes que l'on peut joindre (vendeur seulement). */
  orders?: AttachedOrder[] | undefined;
  orderLink: (orderId: string) => string;
  empty: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [orderId, setOrderId] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => {
    load()
      .then(setMessages)
      .catch(() => setMessages((current) => current ?? []));
  }, [load]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const count = messages?.length ?? 0;
  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: 'end' });
  }, [count]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() && !file) return;
    setBusy(true);
    setError(undefined);
    try {
      const sent = await send({ text, file, orderId: orderId || null });
      setMessages((current) => [...(current ?? []), sent]);
      setText('');
      setFile(null);
      setOrderId('');
      if (fileInput.current) fileInput.current.value = '';
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Le message n’est pas parti. Réessayez.');
    } finally {
      setBusy(false);
    }
  }

  let lastDay = '';
  return (
    <div className={styles.chat}>
      <div className={styles.feed} role="log" aria-label="Messages" aria-live="polite">
        {messages === null ? (
          <p className={styles.hint}>Chargement…</p>
        ) : messages.length === 0 ? (
          <p className={styles.hint}>{empty}</p>
        ) : (
          messages.map((m) => {
            const day = formatDay(m.created_at);
            const showDay = day !== lastDay;
            lastDay = day;
            const mine = m.sender === me;
            return (
              <div key={m.id} className={styles.row}>
                {showDay && <p className={styles.day}>{day}</p>}
                <div className={`${styles.bubble} ${mine ? styles.mine : styles.theirs}`}>
                  {!mine && (
                    <span className={styles.who}>
                      {m.sender === 'admin' ? 'Équipe ADG' : 'Vendeur'}
                    </span>
                  )}
                  {m.attachment?.kind === 'image' && (
                    <a href={m.attachment.url} target="_blank" rel="noreferrer">
                      <img src={m.attachment.url} alt="Photo jointe" className={styles.media} />
                    </a>
                  )}
                  {m.attachment?.kind === 'video' && (
                    <video src={m.attachment.url} controls className={styles.media}>
                      <track kind="captions" />
                    </video>
                  )}
                  {m.order && (
                    <Link to={orderLink(m.order.id)} className={styles.order}>
                      Commande {orderLabel(m.order)}
                    </Link>
                  )}
                  {m.text && <p className={styles.text}>{m.text}</p>}
                  <span className={styles.meta}>
                    {time(m.created_at)}
                    {mine && <span>{m.read_at ? ' · Lu' : ' · Envoyé'}</span>}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottom} />
      </div>

      <form className={styles.composer} onSubmit={(e) => void submit(e)}>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {(file || orderId) && (
          <p className={styles.chips}>
            {file && (
              <span>
                {file.type.startsWith('video') ? 'Vidéo' : 'Photo'} : {file.name}{' '}
                <button type="button" onClick={() => setFile(null)} aria-label="Retirer le fichier">
                  ×
                </button>
              </span>
            )}
          </p>
        )}
        {orders && orders.length > 0 && (
          <select
            className={styles.select}
            aria-label="Joindre une commande"
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
          >
            <option value="">Joindre une commande (facultatif)</option>
            {orders.map((o) => (
              <option key={o.id} value={o.id}>
                {orderLabel(o)}
              </option>
            ))}
          </select>
        )}
        <div className={styles.inputRow}>
          <label className={styles.attach}>
            <span className={styles.visuallyHidden}>Joindre une photo ou une vidéo</span>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="m20 11.5-8.3 8.3a5 5 0 0 1-7.1-7.1l8.3-8.3a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <textarea
            className={styles.input}
            aria-label="Votre message"
            placeholder="Écrire un message"
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="submit"
            className={styles.send}
            disabled={busy || (!text.trim() && !file)}
            aria-label="Envoyer"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 12 20 4l-6 16-3-7-7-1Z" fill="currentColor" />
            </svg>
          </button>
        </div>
      </form>
    </div>
  );
}
