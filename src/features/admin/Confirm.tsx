import { useState } from 'react';
import type { ReactNode } from 'react';

import { Button, Card, TextField } from '../../shared/ui';
import styles from './Admin.module.css';

type Props = {
  label: string;
  question: ReactNode;
  confirmLabel: string;
  /** Motif obligatoire (refus, suspension) : montré au vendeur. */
  reasonLabel?: string;
  /** Message si le champ est vide (par défaut : motif montré au vendeur). */
  reasonError?: string;
  variant?: 'primary' | 'secondary';
  onConfirm: (reason?: string) => Promise<void>;
};

/** Action sensible en deux temps : bouton, puis confirmation (avec motif si demandé). */
export function ConfirmAction({
  label,
  question,
  confirmLabel,
  reasonLabel,
  reasonError = 'Indiquez le motif : il sera montré au vendeur.',
  variant = 'primary',
  onConfirm,
}: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (reasonLabel && !reason.trim()) {
      setError(reasonError);
      return;
    }
    setBusy(true);
    try {
      await onConfirm(reasonLabel ? reason.trim() : undefined);
      setOpen(false);
      setReason('');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button variant={variant} onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }
  return (
    <Card className={styles.confirm}>
      <div>{question}</div>
      {reasonLabel && (
        <TextField
          label={reasonLabel}
          value={reason}
          error={error}
          onChange={(e) => {
            setReason(e.target.value);
            setError(undefined);
          }}
        />
      )}
      <Button aria-busy={busy} onClick={() => void confirm()}>
        {busy ? 'Enregistrement…' : confirmLabel}
      </Button>
      <Button variant="secondary" onClick={() => setOpen(false)}>
        Annuler
      </Button>
    </Card>
  );
}
