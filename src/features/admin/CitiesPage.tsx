import { useCallback, useEffect, useState } from 'react';

import { apiErrorMessage } from '../../shared/lib/apiError';
import { formatXof } from '../../shared/lib/money';
import { Button, Card, Notice, TextField } from '../../shared/ui';
import { createCity, fetchCities, fetchZones, updateCity, updateZone } from './api';
import type { City, DeliveryZone } from './api';
import styles from './Admin.module.css';
import { ConfirmAction } from './Confirm';
import { usePageTitle } from '../../shared/lib/usePageTitle';

const toInt = (v: string) => Number(v.replace(/\D/g, ''));
const zoneName = (n: number) => (n === 0 ? 'Hors de Dakar' : `Zone ${n}`);
const ZONE_ORDER = [1, 2, 3, 4, 5, 0];

/**
 * SC-40 : zones et tarifs de livraison (DEC-134, DEC-135). Le client paie le tarif de la zone en
 * plus des produits. Dakar : 5 zones de quartiers ; ailleurs : forfait unique. Un tarif ne change
 * que les nouvelles commandes ; chaque changement est inscrit dans le journal.
 */
export function CitiesPage() {
  usePageTitle('Zones et tarifs de livraison');
  const [cities, setCities] = useState<City[] | null>(null);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [name, setName] = useState('');
  const [zone, setZone] = useState(1);

  const load = useCallback(() => {
    fetchCities()
      .then((p) => setCities(p.results))
      .catch(() => setCities([]));
    fetchZones()
      .then(setZones)
      .catch(() => setZones([]));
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
        text: apiErrorMessage(err, 'L’enregistrement n’a pas abouti.'),
      });
    }
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Zones et tarifs de livraison</h1>
      <p className={styles.muted}>
        Le client paie la livraison en plus des produits ; la commission du vendeur n’est pas
        touchée. Un nouveau tarif ne s’applique qu’aux commandes créées après le changement.
      </p>
      {notice && <Notice tone={notice.tone} title={notice.text} />}

      <Card>
        <h2 className={styles.cardTitle}>Tarifs</h2>
        <ul className={styles.rows}>
          {ZONE_ORDER.map((n) => zones.find((z) => z.number === n))
            .filter((z): z is DeliveryZone => Boolean(z))
            .map((z) => (
              <ZoneRow
                key={z.number}
                zone={z}
                onSave={(fee) =>
                  run(() => updateZone(z.number, fee), `Tarif ${zoneName(z.number)} enregistré.`)
                }
              />
            ))}
        </ul>
      </Card>

      {cities === null ? (
        <p className={styles.muted}>Chargement…</p>
      ) : (
        ZONE_ORDER.map((n) => {
          const places = cities.filter((c) => c.zone === n);
          if (places.length === 0) return null;
          return (
            <section key={n} aria-labelledby={`zone-${n}`}>
              <h2 id={`zone-${n}`} className={styles.cardTitle}>
                {n === 0 ? 'Villes hors de Dakar' : `Quartiers · ${zoneName(n)}`}
              </h2>
              <ul className={styles.rows}>
                {places.map((city) => (
                  <CityRow
                    key={city.id}
                    city={city}
                    onSave={(body, msg) => run(() => updateCity(city.id, body), msg)}
                  />
                ))}
              </ul>
            </section>
          );
        })
      )}

      <Card>
        <h2 className={styles.cardTitle}>Ajouter un quartier ou une ville</h2>
        <TextField label="Nom du lieu" value={name} onChange={(e) => setName(e.target.value)} />
        <ZoneSelect label="Zone du nouveau lieu" value={zone} onChange={setZone} />
        <Button
          variant="secondary"
          onClick={() =>
            void run(
              () =>
                createCity({ name: name.trim(), zone, is_active: true }).then(() => setName('')),
              `« ${name.trim()} » ajouté en ${zoneName(zone)}.`,
            )
          }
        >
          Ajouter
        </Button>
      </Card>
    </div>
  );
}

function ZoneSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (zone: number) => void;
}) {
  return (
    <select
      className={styles.select}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {ZONE_ORDER.map((n) => (
        <option key={n} value={n}>
          {n === 0 ? 'Hors de Dakar' : `Dakar · ${zoneName(n)}`}
        </option>
      ))}
    </select>
  );
}

function ZoneRow({ zone, onSave }: { zone: DeliveryZone; onSave: (fee: number) => Promise<void> }) {
  const [fee, setFee] = useState(String(zone.fee_xof));
  const name = zoneName(zone.number);
  return (
    <li className={styles.row}>
      <span className={styles.rowTop}>
        <strong>{name}</strong>
        <span className={styles.rowMeta}>{formatXof(zone.fee_xof)}</span>
      </span>
      <span className={styles.tools}>
        <TextField
          label={`Nouveau tarif ${name} (F CFA)`}
          inputMode="numeric"
          value={fee}
          onChange={(e) => setFee(e.target.value)}
        />
        {toInt(fee) > 0 && toInt(fee) !== zone.fee_xof && (
          <ConfirmAction
            label={`Enregistrer le tarif ${name}`}
            question={
              <p>
                Passer {name} de {formatXof(zone.fee_xof)} à {formatXof(toInt(fee))} ? Seules les
                nouvelles commandes sont concernées.
              </p>
            }
            confirmLabel="Oui, enregistrer"
            onConfirm={() => onSave(toInt(fee))}
          />
        )}
      </span>
    </li>
  );
}

function CityRow({
  city,
  onSave,
}: {
  city: City;
  onSave: (body: { zone?: number; is_active?: boolean }, message: string) => Promise<void>;
}) {
  return (
    <li className={styles.row}>
      <span className={styles.rowTop}>
        <strong>{city.name}</strong>
        <span className={`${styles.pill} ${city.is_active ? styles.good : styles.bad}`}>
          {city.is_active ? 'Proposé' : 'Masqué'}
        </span>
      </span>
      <span className={styles.rowMeta}>{formatXof(city.transport_fee_xof)} pour le client</span>
      <span className={styles.tools}>
        <ZoneSelect
          label={`Zone de ${city.name}`}
          value={city.zone}
          onChange={(zone) => void onSave({ zone }, `${city.name} passe en ${zoneName(zone)}.`)}
        />
        <Button
          variant="secondary"
          onClick={() =>
            void onSave(
              { is_active: !city.is_active },
              `${city.name} ${city.is_active ? 'masqué' : 'proposé'} aux vendeurs.`,
            )
          }
        >
          {city.is_active ? 'Masquer' : 'Proposer'}
        </Button>
      </span>
    </li>
  );
}
