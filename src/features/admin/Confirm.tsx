import { useId, useState } from 'react';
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
  /** Aide affichée sous le champ (ex. où trouver la référence d'un paiement). */
  reasonHint?: string;
  /** Valeur proposée à l'ouverture (modifiable). */
  reasonDefault?: string;
  /** Contrôle du texte saisi : renvoie un message d'erreur, ou rien si c'est bon. */
  validateReason?: (reason: string) => string | undefined;
  variant?: 'primary' | 'secondary';
  onConfirm: (reason?: string) => Promise<void>;
  /** DEC-158 : bouton désactivé (ex. compte de versement modifié il y a moins de 72 h). */
  disabled?: boolean;
  /** Explication visible (texte, pas seulement la couleur) pendant la désactivation. */
  disabledReason?: string | undefined;
};

/** Action sensible en deux temps : bouton, puis confirmation (avec motif si demandé). */
export function ConfirmAction({
  label,
  question,
  confirmLabel,
  reasonLabel,
  reasonError = 'Indiquez le motif : il sera montré au vendeur.',
  reasonHint,
  reasonDefault = '',
  validateReason,
  variant = 'primary',
  onConfirm,
  disabled = false,
  disabledReason,
}: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const reasonId = useId();

  async function confirm() {
    if (reasonLabel && !reason.trim()) {
      setError(reasonError);
      return;
    }
    const invalid = reasonLabel ? validateReason?.(reason.trim()) : undefined;
    if (invalid) {
      setError(invalid);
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

  if (disabled) {
    return (
      <>
        <Button variant={variant} disabled aria-describedby={disabledReason ? reasonId : undefined}>
          {label}
        </Button>
        {disabledReason && (
          <p id={reasonId} className={styles.notice}>
            {disabledReason}
          </p>
        )}
      </>
    );
  }

  if (!open) {
    return (
      <Button
        variant={variant}
        onClick={() => {
          setReason(reasonDefault);
          setError(undefined);
          setOpen(true);
        }}
      >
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
          {...(reasonHint ? { hint: reasonHint } : {})}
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
