import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { notify } from '../../shared/ui/notify';
import { Button, Card, Notice } from '../../shared/ui';
import { DISPUTE_REASONS, fetchMyDisputes, openDispute } from './disputes';
import type { Dispute, DisputeReason } from './disputes';
import styles from './Orders.module.css';

/** DEC-163 : un vendeur suspendu garde ses litiges antérieurs, pas les nouveaux. */
function describeOpenDisputeError(err: unknown): string {
  if (err instanceof ApiError && err.code === 'dispute_after_suspension') {
    return 'Litige impossible sur cette commande pendant la suspension.';
  }
  return err instanceof ApiError ? err.message : 'Envoi impossible. Réessayez.';
}

/**
 * « Signaler un problème » sur une commande (DEC-122). Si un litige est déjà en cours, on
 * montre son état au lieu du formulaire.
 */
export function DisputeCard({ orderId }: { orderId: string }) {
  const [disputes, setDisputes] = useState<Dispute[] | null>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<DisputeReason | ''>('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const reasonId = useId();
  const messageId = useId();

  useEffect(() => {
    fetchMyDisputes()
      .then((all) => setDisputes(all.filter((d) => d.order_id === orderId)))
      .catch(() => setDisputes([]));
  }, [orderId]);

  if (disputes === null) return null;
  const current = disputes.find((d) => d.status === 'open');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!reason) return setError('Choisissez un motif.');
    if (!message.trim()) return setError('Expliquez le problème en quelques mots.');
    setSending(true);
    setError(undefined);
    try {
      const created = await openDispute(orderId, reason, message.trim());
      setDisputes((list) => [created, ...(list ?? [])]);
      setOpen(false);
      notify('Litige envoyé : notre équipe vous répond ici.');
    } catch (err) {
      setError(describeOpenDisputeError(err));
    } finally {
      setSending(false);
    }
  }

  if (current) {
    return (
      <Notice title="Litige en cours">
        {current.reason_label} : « {current.message} ». Notre équipe vous répond ici.{' '}
        <Link to="/app/litiges">Mes litiges</Link>
      </Notice>
    );
  }

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Signaler un problème
      </Button>
    );
  }

  return (
    <Card>
      <form className={styles.disputeForm} onSubmit={(e) => void submit(e)} noValidate>
        <h2 className={styles.cardTitle}>Signaler un problème</h2>
        <label htmlFor={reasonId}>Motif</label>
        <select
          id={reasonId}
          className={styles.disputeField}
          value={reason}
          onChange={(e) => setReason(e.target.value as DisputeReason)}
        >
          <option value="">Choisir…</option>
          {DISPUTE_REASONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <label htmlFor={messageId}>Votre message</label>
        <textarea
          id={messageId}
          className={styles.disputeField}
          rows={4}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Ce qui s’est passé, en quelques mots"
        />
        {error && <p className={styles.formError}>{error}</p>}
        <Button type="submit" aria-busy={sending}>
          {sending ? 'Envoi…' : 'Envoyer'}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>
          Annuler
        </Button>
      </form>
    </Card>
  );
}
