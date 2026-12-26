import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { formatDay } from '../../shared/lib/date';
import { whatsappUrl } from '../../shared/lib/support';
import { attachmentsOf, orderLabel } from './api';
import type { AttachedOrder, ChatMessage, Draft } from './api';
import styles from './Chat.module.css';
import { Spinner } from '../../shared/ui';

const REFRESH_MS = 15_000; // nouveaux messages visibles en moins d'une minute (DEC-39)

// A-11 : pas de hausse de la limite du proxy (Nginx 110m / Caddy 110MB) ; vérifié ici avant
// l'envoi pour afficher un message clair plutôt qu'un 413 du serveur.
const TOTAL_UPLOAD_LIMIT_BYTES = 110 * 1024 * 1024;

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('fr-SN', { hour: '2-digit', minute: '2-digit' });

/** DEC-162 : droit d'écrire du vendeur. Absent (admin/employé) = aucune restriction. */
export interface WriteAccess {
  canWrite: boolean;
  reason: string;
  maxFilesPerMessage: number;
  /** Reste du quota du jour (`GET seller/messages/status`), si le serveur le renvoie. */
  filesLeftToday?: number;
  bytesLeftToday?: number;
}

function describeSendError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 413) {
      return 'Fichiers trop lourds pour un seul envoi. Envoyez-les en plusieurs fois.';
    }
    if (err.code === 'daily_file_limit') {
      const limit = err.details.limit as number | undefined;
      return `Limite de ${limit ?? '?'} fichiers par jour atteinte. Vous pourrez en envoyer de nouveau demain.`;
    }
    if (err.code === 'daily_volume_limit') {
      return 'Volume de fichiers maximum atteint pour aujourd’hui. Vous pourrez en envoyer de nouveau demain.';
    }
    if (err.code === 'messaging_subscribers_only') {
      return 'La messagerie est réservée aux abonnés. Contactez-nous sur WhatsApp.';
    }
    return err.message;
  }
  return 'Le message n’est pas parti. Réessayez.';
}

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
  writeAccess,
}: {
  /** Qui regarde : ses messages sont à droite. */
  me: 'seller' | 'admin';
  load: () => Promise<ChatMessage[]>;
  send: (draft: Draft) => Promise<ChatMessage>;
  /** Commandes que l'on peut joindre (vendeur seulement). */
  orders?: AttachedOrder[] | undefined;
  orderLink: (orderId: string) => string;
  empty: string;
  /** DEC-162 : restrictions d'écriture (vendeur seulement ; absent = admin/employé, sans limite). */
  writeAccess?: WriteAccess;
}) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [orderId, setOrderId] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // H-18 : admin et employé (pas de `writeAccess` fourni) n'ont aucune limite de fichiers.
  const maxFiles = writeAccess ? writeAccess.maxFilesPerMessage : Number.POSITIVE_INFINITY;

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

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files ? Array.from(event.target.files) : [];
    if (selected.length === 0) return;
    if (selected.length > maxFiles) {
      setError(`${maxFiles} fichiers maximum par message.`);
      setFiles(selected.slice(0, maxFiles));
      return;
    }
    setError(undefined);
    setFiles(selected);
  }

  function removeFile(index: number) {
    setFiles((current) => current.filter((_, i) => i !== index));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() && files.length === 0) return;
    const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
    if (totalBytes > TOTAL_UPLOAD_LIMIT_BYTES) {
      setError('Envoyez les vidéos en plusieurs messages.');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const sent = await send({ text, files, orderId: orderId || null });
      setMessages((current) => [...(current ?? []), sent]);
      setText('');
      setFiles([]);
      setOrderId('');
      if (fileInput.current) fileInput.current.value = '';
    } catch (err) {
      setError(describeSendError(err));
    } finally {
      setBusy(false);
    }
  }

  let lastDay = '';
  return (
    <div className={styles.chat}>
      <div className={styles.feed} role="log" aria-label="Messages" aria-live="polite">
        {messages === null ? (
          <Spinner />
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
                  {attachmentsOf(m).map((attachment, i) =>
                    attachment.kind === 'image' ? (
                      <a
                        key={attachment.id ?? `${m.id}-${i}`}
                        href={attachment.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img src={attachment.url} alt="Photo jointe" className={styles.media} />
                      </a>
                    ) : (
                      <video
                        key={attachment.id ?? `${m.id}-${i}`}
                        src={attachment.url}
                        controls
                        className={styles.media}
                      >
                        <track kind="captions" />
                      </video>
                    ),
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

      {writeAccess && !writeAccess.canWrite ? (
        <div className={styles.locked} role="status">
          <p>La messagerie est réservée aux abonnés. Contactez-nous sur WhatsApp.</p>
          {whatsappUrl() && (
            <a
              className={styles.whatsapp}
              href={whatsappUrl() ?? ''}
              target="_blank"
              rel="noreferrer"
            >
              Ouvrir WhatsApp
            </a>
          )}
        </div>
      ) : (
        <form className={styles.composer} onSubmit={(e) => void submit(e)}>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          {writeAccess?.filesLeftToday !== undefined &&
            Number.isFinite(writeAccess.filesLeftToday) && (
              <p className={styles.hint}>
                {writeAccess.filesLeftToday} fichier{writeAccess.filesLeftToday > 1 ? 's' : ''}{' '}
                restant{writeAccess.filesLeftToday > 1 ? 's' : ''} aujourd’hui
                {writeAccess.bytesLeftToday !== undefined &&
                  ` (${Math.max(0, Math.round(writeAccess.bytesLeftToday / (1024 * 1024)))} Mo)`}
                .
              </p>
            )}
          {files.length > 0 && (
            <p className={styles.chips}>
              {Number.isFinite(maxFiles) && (
                <span>
                  {files.length}/{maxFiles} fichiers{' '}
                </span>
              )}
              {files.map((f, i) => (
                <span key={`${f.name}-${i}`}>
                  {f.name}{' '}
                  <button
                    type="button"
                    onClick={() => removeFile(i)}
                    aria-label={`Retirer ${f.name}`}
                  >
                    ×
                  </button>{' '}
                </span>
              ))}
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
                multiple
                accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
                onChange={handleFileChange}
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
              disabled={busy || (!text.trim() && files.length === 0)}
              aria-label="Envoyer"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M4 12 20 4l-6 16-3-7-7-1Z" fill="currentColor" />
              </svg>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
