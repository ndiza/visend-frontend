import { useEffect, useState } from 'react';

import { ApiError } from '../../shared/api/client';
import { Button, Card, Notice, TextField } from '../../shared/ui';
import { fetchCatalogSettings, saveCatalogSettings } from './api';
import styles from './Admin.module.css';

/** Seuil de stock bas affiché sur l'accueil admin (5 par défaut). Changement journalisé. */
export function StockThresholdCard() {
  const [value, setValue] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string }>();

  useEffect(() => {
    fetchCatalogSettings()
      .then((s) => setValue(String(s.low_stock_threshold)))
      .catch(() => setValue(null));
  }, []);

  async function save() {
    const n = Number((value ?? '').replace(/\D/g, ''));
    if (!(value ?? '').trim()) {
      setNotice({ tone: 'danger', text: 'Indiquez un nombre.' });
      return;
    }
    try {
      const saved = await saveCatalogSettings(n);
      setValue(String(saved.low_stock_threshold));
      setNotice({ tone: 'success', text: `Seuil enregistré : ${saved.low_stock_threshold}.` });
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'Non enregistré.',
      });
    }
  }

  if (value === null) return null;
  return (
    <Card>
      <h2 className={styles.cardTitle}>Stock bas</h2>
      <p className={styles.muted}>
        Un produit publié apparaît dans « Stock bas » sur l’accueil quand il lui reste ce nombre
        d’exemplaires ou moins.
      </p>
      {notice && <Notice tone={notice.tone} title={notice.text} />}
      <TextField
        label="Seuil de stock bas"
        inputMode="numeric"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Button variant="secondary" onClick={() => void save()}>
        Enregistrer le seuil
      </Button>
    </Card>
  );
}
