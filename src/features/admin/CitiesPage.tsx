import { useCallback, useEffect, useState } from 'react';

import { ApiError } from '../../shared/api/client';
import { formatXof } from '../../shared/lib/money';
import { Button, Card, Checkbox, Notice, TextField } from '../../shared/ui';
import { createCity, fetchCities, updateCity } from './api';
import type { City } from './api';
import styles from './Admin.module.css';
import { ConfirmAction } from './Confirm';

const toInt = (v: string) => Number(v.replace(/\D/g, ''));

/**
 * SC-40 : grille des villes (DEC-54). Dakar est gratuit pour le client (DEC-50). Un tarif ne
 * change que les nouvelles commandes ; chaque changement est inscrit dans le journal.
 */
export function CitiesPage() {
  const [cities, setCities] = useState<City[] | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [name, setName] = useState('');
  const [fee, setFee] = useState('');
  const [isDakar, setIsDakar] = useState(false);

  const load = useCallback(() => {
    fetchCities()
      .then((p) => setCities(p.results))
      .catch(() => setCities([]));
  }, []);

  useEffect(load, [load]);

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      setNotice({ tone: 'success', text: success });
      load();
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'L’enregistrement n’a pas abouti.',
      });
    }
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Villes et transport</h1>
      <p className={styles.muted}>
        Un nouveau tarif ne s’applique qu’aux commandes créées après le changement. Pour charger
        toute la grille d’un coup, voir docs/operations/grille-transport.md.
      </p>
      {notice && <Notice tone={notice.tone} title={notice.text} />}

      {cities === null ? (
        <p className={styles.muted}>Chargement…</p>
      ) : (
        <ul className={styles.rows}>
          {cities.map((city) => (
            <CityRow
              key={city.id}
              city={city}
              onSave={(body, msg) => run(() => updateCity(city.id, body), msg)}
            />
          ))}
        </ul>
      )}

      <Card>
        <h2 className={styles.cardTitle}>Ajouter une ville</h2>
        <TextField label="Nom de la ville" value={name} onChange={(e) => setName(e.target.value)} />
        <Checkbox checked={isDakar} onChange={setIsDakar}>
          Dans Dakar (livraison gratuite pour le client)
        </Checkbox>
        {!isDakar && (
          <TextField
            label="Tarif du transport (F CFA)"
            inputMode="numeric"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
          />
        )}
        <Button
          variant="secondary"
          onClick={() =>
            void run(
              () =>
                createCity({
                  name: name.trim(),
                  is_dakar: isDakar,
                  transport_fee_xof: isDakar ? 0 : toInt(fee),
                  is_active: true,
                }).then(() => {
                  setName('');
                  setFee('');
                }),
              `Ville « ${name.trim()} » ajoutée.`,
            )
          }
        >
          Ajouter
        </Button>
      </Card>
    </div>
  );
}

function CityRow({
  city,
  onSave,
}: {
  city: City;
  onSave: (body: Partial<City>, message: string) => Promise<void>;
}) {
  const [fee, setFee] = useState(String(city.transport_fee_xof));
  return (
    <li className={styles.row}>
      <span className={styles.rowTop}>
        <strong>{city.name}</strong>
        <span className={`${styles.pill} ${city.is_active ? styles.good : styles.bad}`}>
          {city.is_active ? 'Proposée' : 'Masquée'}
        </span>
      </span>
      {city.is_dakar ? (
        <span className={styles.rowMeta}>Dakar · livraison gratuite pour le client</span>
      ) : (
        <span className={styles.tools}>
          <TextField
            label={`Tarif actuel : ${formatXof(city.transport_fee_xof)}`}
            inputMode="numeric"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
          />
        </span>
      )}
      <span className={styles.tools}>
        {!city.is_dakar && toInt(fee) !== city.transport_fee_xof && (
          <ConfirmAction
            label="Enregistrer le tarif"
            question={
              <p>
                Passer {city.name} de {formatXof(city.transport_fee_xof)} à {formatXof(toInt(fee))}{' '}
                ? Seules les nouvelles commandes sont concernées.
              </p>
            }
            confirmLabel="Oui, enregistrer"
            onConfirm={() =>
              onSave({ transport_fee_xof: toInt(fee) }, `Tarif de ${city.name} enregistré.`)
            }
          />
        )}
        <Button
          variant="secondary"
          onClick={() =>
            void onSave(
              { is_active: !city.is_active },
              `${city.name} ${city.is_active ? 'masquée' : 'proposée'} aux vendeurs.`,
            )
          }
        >
          {city.is_active ? 'Masquer' : 'Proposer'}
        </Button>
      </span>
    </li>
  );
}
