import { useCallback, useEffect, useState } from 'react';

import { apiErrorMessage } from '../../shared/lib/apiError';
import { formatDate, formatDayTime } from '../../shared/lib/date';
import { Button, Card, Notice, TextField } from '../../shared/ui';
import { createStaff, fetchStaff, resendStaffInvitation, setStaffActive } from './api';
import type { StaffMember } from './api';
import styles from './Admin.module.css';
import { ConfirmAction } from './Confirm';
import { usePageTitle } from '../../shared/lib/usePageTitle';

/**
 * Employés (DEC-156) : l'admin les ajoute ; chacun reçoit un e-mail pour choisir son mot de
 * passe, puis se connecte. Ils font les tâches du quotidien sans voir aucun chiffre financier.
 */
export function StaffPage() {
  usePageTitle('Employés');
  const [rows, setRows] = useState<StaffMember[] | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning' | 'danger'; text: string }>();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');

  const load = useCallback(() => {
    fetchStaff()
      .then(setRows)
      .catch(() => setRows([]));
  }, []);

  useEffect(load, [load]);

  function fail(err: unknown) {
    setNotice({
      tone: 'danger',
      text: apiErrorMessage(err, 'L’enregistrement n’a pas abouti.'),
    });
  }

  async function add() {
    if (!fullName.trim() || !email.trim()) {
      setNotice({ tone: 'danger', text: 'Indiquez le nom et l’adresse e-mail de l’employé.' });
      return;
    }
    try {
      const created = await createStaff({ full_name: fullName.trim(), email: email.trim() });
      setFullName('');
      setEmail('');
      setNotice(
        created.email_sent
          ? {
              tone: 'success',
              text: `${created.full_name} est ajouté. Un e-mail lui a été envoyé pour choisir son mot de passe.`,
            }
          : {
              tone: 'warning',
              text: `${created.full_name} est ajouté, mais l’e-mail n’est pas parti. Utilisez « Renvoyer le lien ».`,
            },
      );
      load();
    } catch (err) {
      fail(err);
    }
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Employés</h1>
      <p className={styles.muted}>
        Vos employés traitent les commandes, les livraisons, les produits et le stock, la messagerie
        et les litiges. Ils ne voient aucun chiffre financier et ne touchent ni aux espèces, ni aux
        commissions, ni aux abonnements.
      </p>
      {notice && <Notice tone={notice.tone} title={notice.text} />}

      <Card>
        <h2 className={styles.cardTitle}>Ajouter un employé</h2>
        <TextField
          label="Nom complet"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <TextField
          label="Adresse e-mail"
          type="email"
          hint="Il s’en servira pour se connecter. Il recevra un lien pour choisir son mot de passe."
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button onClick={() => void add()}>Ajouter</Button>
      </Card>

      {rows === null ? (
        <p className={styles.muted}>Chargement…</p>
      ) : rows.length === 0 ? (
        <p className={styles.muted}>Aucun employé pour le moment.</p>
      ) : (
        <ul className={styles.rows}>
          {rows.map((row) => (
            <li key={row.id} className={styles.row}>
              <span className={styles.rowTop}>
                <strong>{row.full_name}</strong>
                <span
                  className={`${styles.pill} ${
                    !row.is_active ? styles.bad : row.invitation_pending ? styles.wait : styles.good
                  }`}
                >
                  {!row.is_active
                    ? 'Désactivé'
                    : row.invitation_pending
                      ? 'Mot de passe pas encore choisi'
                      : 'Actif'}
                </span>
              </span>
              <span className={styles.rowMeta}>
                {row.email} · ajouté le {formatDate(row.date_joined)}
                {row.last_login && ` · dernière connexion ${formatDayTime(row.last_login)}`}
              </span>
              <span className={styles.tools}>
                {row.is_active && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void resendStaffInvitation(row.id)
                        .then((r) =>
                          setNotice(
                            r.email_sent
                              ? { tone: 'success', text: `Lien renvoyé à ${row.email}.` }
                              : { tone: 'warning', text: 'L’e-mail n’est pas parti. Réessayez.' },
                          ),
                        )
                        .catch(fail)
                    }
                  >
                    Renvoyer le lien
                  </Button>
                )}
                <ConfirmAction
                  label={
                    row.is_active ? `Désactiver ${row.full_name}` : `Réactiver ${row.full_name}`
                  }
                  question={
                    <p>
                      {row.is_active
                        ? `${row.full_name} ne pourra plus se connecter. Ses actions restent dans le journal.`
                        : `${row.full_name} pourra de nouveau se connecter.`}
                    </p>
                  }
                  confirmLabel={row.is_active ? 'Oui, désactiver' : 'Oui, réactiver'}
                  onConfirm={() =>
                    setStaffActive(row.id, !row.is_active)
                      .then(() => {
                        setNotice({
                          tone: 'success',
                          text: `${row.full_name} ${row.is_active ? 'désactivé' : 'réactivé'}.`,
                        });
                        load();
                      })
                      .catch(fail)
                  }
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
