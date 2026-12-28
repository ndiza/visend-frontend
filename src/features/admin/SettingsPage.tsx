import { useEffect, useState } from 'react';

import { formatDayTime } from '../../shared/lib/date';
import { Button, Card, Notice, TextField } from '../../shared/ui';
import { fetchReceivingAccounts, saveReceivingAccounts } from './api';
import { StockThresholdCard } from './StockThresholdCard';
import { TutorialVideoCard } from './TutorialVideoCard';
import type { ReceivingAccounts } from './api';
import styles from './Admin.module.css';
import { usePageTitle } from '../../shared/lib/usePageTitle';

/** Réglages : numéros Wave / Orange Money d’Access Digital Groupe qui reçoivent les paiements (DEC-96). */
export function SettingsPage() {
  usePageTitle('Réglages');
  const [form, setForm] = useState<ReceivingAccounts | null>(null);
  const [saved, setSaved] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchReceivingAccounts()
      .then(setForm)
      .catch(() => setError('Impossible de charger les réglages.'));
  }, []);

  async function save() {
    if (!form) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await saveReceivingAccounts({
        wave_number: form.wave_number,
        orange_money_number: form.orange_money_number,
      });
      setForm(result);
      setSaved('Numéros enregistrés. Le changement est inscrit dans l’historique.');
    } catch {
      setError('L’enregistrement n’a pas abouti. Réessayez.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Réglages</h1>
      {saved && <Notice tone="success" title={saved} />}
      {error && <Notice tone="danger" title={error} />}
      {form && (
        <Card>
          <h2 className={styles.cardTitle}>Numéros qui reçoivent les paiements hors de Dakar</h2>
          <p className={styles.muted}>
            Affichés à l’admin pendant l’appel du transporteur et dans le message envoyé au client.
          </p>
          <TextField
            label="Numéro Wave d’Access Digital Groupe"
            value={form.wave_number}
            onChange={(e) => setForm({ ...form, wave_number: e.target.value })}
          />
          <TextField
            label="Numéro Orange Money d’Access Digital Groupe"
            value={form.orange_money_number}
            onChange={(e) => setForm({ ...form, orange_money_number: e.target.value })}
          />
          {form.updated_at && (
            <p className={styles.muted}>Dernière modification : {formatDayTime(form.updated_at)}</p>
          )}
          <Button arrow aria-busy={busy} onClick={() => void save()}>
            {busy ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </Card>
      )}
      <StockThresholdCard />
      <TutorialVideoCard />
    </div>
  );
}
