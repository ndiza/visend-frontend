import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { ApiError } from '../../../shared/api/client';
import { formatDayTime } from '../../../shared/lib/date';
import { formatSize } from '../../../shared/lib/size';
import { Button, Card, ChoiceGroup, Notice, TextField } from '../../../shared/ui';
import {
  adjustStock,
  createProduct,
  fetchAdminProduct,
  fetchCategories,
  fetchProductJournal,
  fetchStockMovements,
  moveMedia,
  removeMedia,
  updateProduct,
  uploadMedia,
} from '../api';
import type {
  AdminCategory,
  AdminProduct,
  JournalEntry,
  ProductInput,
  StockMovementRow,
} from '../api';
import styles from '../Admin.module.css';
import { ConfirmAction } from '../Confirm';
import { Journal } from '../Journal';
import { formatXof } from '../../../shared/lib/money';
import { notify } from '../../../shared/ui/notify';
import { useIsStaff } from '../role';

type Form = {
  name: string;
  description: string;
  price: string;
  commission: string;
  purchase: string;
  status: AdminProduct['status'];
  preview: boolean;
  trial: boolean;
  /** Identifiant de catégorie ; chaîne vide = « Autres ». */
  category: string;
};
const toInt = (v: string) => Number(v.replace(/\D/g, ''));

/** SC-32 et SC-33 : fiche produit (création, modification, médias) et stock motivé. */
export function ProductEditPage() {
  const { productId } = useParams();
  const isNew = !productId;
  const isStaff = useIsStaff();
  const navigate = useNavigate();
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [form, setForm] = useState<Form>({
    name: '',
    description: '',
    price: '',
    commission: '',
    purchase: '',
    status: 'draft',
    preview: false,
    trial: false,
    category: '',
  });
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const [movements, setMovements] = useState<StockMovementRow[] | null>(null);
  const [journal, setJournal] = useState<JournalEntry[] | null>(null);

  const reloadSide = useCallback(() => {
    if (!productId) return;
    fetchStockMovements(productId)
      .then(setMovements)
      .catch(() => setMovements([]));
    // DEC-153 : le journal du produit montre des prix, il reste à l'admin.
    if (isStaff) return;
    fetchProductJournal(productId)
      .then(setJournal)
      .catch(() => setJournal([]));
  }, [productId, isStaff]);

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!productId) return;
    fetchAdminProduct(productId)
      .then((p) => {
        setProduct(p);
        setForm({
          name: p.name,
          description: p.description,
          price: String(p.price_xof),
          commission: String(p.commission_xof),
          purchase: p.purchase_price_xof === null ? '' : String(p.purchase_price_xof),
          status: p.status,
          preview: p.in_public_preview,
          trial: p.visible_in_trial,
          category: p.category ?? '',
        });
      })
      .catch(() => setNotice({ tone: 'danger', text: 'Produit introuvable.' }));
    reloadSide();
  }, [productId, reloadSide]);

  async function save() {
    const found: typeof errors = {};
    if (!form.name.trim()) found.name = 'Indiquez le nom.';
    if (!form.description.trim()) found.description = 'Indiquez une description.';
    if (!isStaff) {
      if (!toInt(form.price)) found.price = 'Indiquez le prix de vente, en F CFA.';
      if (!toInt(form.commission))
        found.commission = 'Indiquez la commission du vendeur, en F CFA.';
      if (!toInt(form.purchase)) found.purchase = 'Indiquez le prix d’achat, en F CFA.';
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    const body: ProductInput = {
      name: form.name.trim(),
      description: form.description.trim(),
      price_xof: toInt(form.price),
      commission_xof: toInt(form.commission),
      purchase_price_xof: toInt(form.purchase), // obligatoire (vérifié aussi par le serveur)
      status: form.status,
      in_public_preview: form.preview,
      visible_in_trial: form.trial,
      category: form.category || null,
    };
    // DEC-153 : l'employé ne change aucun montant (refusé aussi par le serveur).
    const staffBody: Partial<ProductInput> = {
      name: body.name,
      description: body.description,
      status: body.status,
      category: body.category ?? null,
    };
    try {
      if (isNew) {
        const created = await createProduct(body);
        void navigate(`/admin/produits/${created.id}`, { replace: true });
      } else if (productId) {
        setProduct(await updateProduct(productId, isStaff ? staffBody : body));
        setNotice(undefined); // la confirmation s'affiche en notification
        reloadSide();
      }
    } catch (err) {
      setNotice({
        tone: 'danger',
        text: err instanceof ApiError ? err.message : 'L’enregistrement n’a pas abouti.',
      });
    }
  }

  const field = (key: Exclude<keyof Form, 'status' | 'preview' | 'trial' | 'category'>) => ({
    value: form[key],
    error: errors[key],
    onChange: (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  return (
    <div className={styles.page}>
      <Link to="/admin/produits" className={styles.back}>
        ← Produits
      </Link>
      <div className={styles.head}>
        <h1 className={styles.title}>
          {isNew ? 'Nouveau produit' : (product?.name ?? 'Chargement…')}
        </h1>
        {product && (
          <span className={styles.muted}>
            {product.visible_from_level !== null
              ? `Visible dès le niveau ${product.visible_from_level}`
              : 'Visible par aucun niveau (commission trop élevée)'}
          </span>
        )}
      </div>
      {notice && <Notice tone={notice.tone} title={notice.text} />}

      <div className={styles.detail}>
        <div className={styles.column}>
          <Card>
            <h2 className={styles.cardTitle}>Fiche</h2>
            <TextField label="Nom" {...field('name')} />
            <TextField label="Description" {...field('description')} />
            {isStaff ? (
              <p className={styles.muted}>
                Prix de vente : <strong>{product ? formatXof(product.price_xof) : '…'}</strong> ·
                commission : <strong>{product ? formatXof(product.commission_xof) : '…'}</strong>.
                Les montants sont modifiés par l’administrateur.
              </p>
            ) : (
              <>
                <TextField
                  label="Prix de vente au client (F CFA)"
                  inputMode="numeric"
                  {...field('price')}
                />
                <TextField
                  label="Commission du vendeur (F CFA)"
                  inputMode="numeric"
                  hint="Elle décide aussi des niveaux qui voient le produit."
                  {...field('commission')}
                />
                <TextField
                  label="Prix d’achat (F CFA)"
                  inputMode="numeric"
                  hint="Obligatoire. Visible par l’admin seulement, sert au calcul de la marge."
                  {...field('purchase')}
                />
              </>
            )}
            <label className={styles.selectField}>
              <span>Catégorie</span>
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                <option value="">Autres (sans catégorie)</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <ChoiceGroup
              legend="Statut"
              name="status"
              value={form.status}
              onChange={(status) => setForm((f) => ({ ...f, status }))}
              options={[
                { value: 'draft', label: 'Brouillon' },
                { value: 'published', label: 'Publié' },
                { value: 'archived', label: 'Archivé' },
              ]}
            />
            <Button arrow onClick={() => void save()}>
              {isNew ? 'Créer le produit' : 'Enregistrer'}
            </Button>
            {product && (
              <Link to={`/admin/produits/${product.id}/apercu`} className={styles.previewLink}>
                Voir l’aperçu vendeur
              </Link>
            )}
          </Card>
          {product && (
            <MediaCard
              product={product}
              onChange={(p) => {
                setProduct(p);
                reloadSide();
              }}
            />
          )}
        </div>
        {product && (
          <div className={styles.column}>
            <StockCard
              product={product}
              movements={movements}
              onChange={(p) => {
                setProduct(p);
                reloadSide();
              }}
            />
            {!isStaff && <Journal entries={journal} />}
          </div>
        )}
      </div>
    </div>
  );
}

function StockCard({
  product,
  movements,
  onChange,
}: {
  product: AdminProduct;
  movements: StockMovementRow[] | null;
  onChange: (p: AdminProduct) => void;
}) {
  const [kind, setKind] = useState<'entry' | 'correction'>('entry');
  const [quantity, setQuantity] = useState('');
  const [direction, setDirection] = useState<'add' | 'remove'>('remove');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ quantity?: string; reason?: string; form?: string }>({});
  const [done, setDone] = useState<string>();

  async function save() {
    const qty = Number(quantity.replace(/\D/g, ''));
    const found: typeof errors = {};
    if (!qty) found.quantity = 'Indiquez une quantité.';
    if (!reason.trim())
      found.reason = 'Le motif est obligatoire : il est inscrit dans l’historique.';
    setErrors(found);
    if (Object.keys(found).length) return;
    const delta = kind === 'entry' || direction === 'add' ? qty : -qty;
    try {
      const updated = await adjustStock(product.id, { kind, delta, reason: reason.trim() });
      onChange(updated);
      setDone(`Stock mis à jour : ${updated.stock_available} disponible(s).`);
      setQuantity('');
      setReason('');
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'La correction n’a pas abouti.' });
    }
  }

  return (
    <Card>
      <h2 className={styles.cardTitle}>Stock : {product.stock_available} disponible(s)</h2>
      {done && <Notice tone="success" title={done} />}
      {errors.form && <Notice tone="danger" title={errors.form} />}
      <ChoiceGroup
        legend="Mouvement"
        name="kind"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'entry', label: 'Arrivage' },
          { value: 'correction', label: 'Correction' },
        ]}
      />
      {kind === 'correction' && (
        <ChoiceGroup
          legend="Sens"
          name="direction"
          value={direction}
          onChange={setDirection}
          options={[
            { value: 'remove', label: 'Retirer' },
            { value: 'add', label: 'Ajouter' },
          ]}
        />
      )}
      <TextField
        label="Quantité"
        inputMode="numeric"
        value={quantity}
        error={errors.quantity}
        onChange={(e) => setQuantity(e.target.value)}
      />
      <TextField
        label="Motif"
        placeholder="Ex. : arrivage du fournisseur, inventaire, produit cassé"
        value={reason}
        error={errors.reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <Button variant="secondary" onClick={() => void save()}>
        Enregistrer le mouvement
      </Button>
      <h3 className={styles.groupTitle}>Derniers mouvements</h3>
      {movements === null ? (
        <p className={styles.muted}>Chargement…</p>
      ) : movements.length === 0 ? (
        <p className={styles.muted}>Aucun mouvement.</p>
      ) : (
        <ol className={styles.journal}>
          {movements.slice(0, 30).map((m, i) => (
            <li key={`${m.created_at}-${i}`}>
              <strong>
                {m.delta > 0 ? '+' : ''}
                {m.delta} · {m.reason_label}
              </strong>
              {m.note && <span>{m.note}</span>}
              <small>
                {m.author || 'Plateforme'} · {formatDayTime(m.created_at)}
              </small>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function MediaCard({
  product,
  onChange,
}: {
  product: AdminProduct;
  onChange: (p: AdminProduct) => void;
}) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string | null>(null);
  const firstImage = product.media.find((m) => m.kind === 'image');

  const kindOf = (file: File) => (file.type.startsWith('video/') ? 'video' : 'image');
  const fail = (err: unknown) =>
    setError(err instanceof ApiError ? err.message : 'L’envoi n’a pas abouti.');

  // Ajout : l'envoi part dès le choix des fichiers (plusieurs possibles).
  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy('add');
    setError(undefined);
    try {
      let latest = product;
      for (const file of Array.from(files)) {
        latest = await uploadMedia(product.id, kindOf(file), file);
      }
      onChange(latest);
      if (files.length > 1) notify(`${files.length} photos ou vidéos ajoutées.`);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  // Remplacer : le nouveau fichier prend la place de l'ancien, puis l'ancien est retiré.
  async function replace(index: number, oldUrl: string, file: File | undefined) {
    if (!file) return;
    setBusy(oldUrl);
    setError(undefined);
    try {
      const before = new Set(product.media.map((m) => m.id));
      const added = await uploadMedia(product.id, kindOf(file), file);
      const fresh = added.media.find((m) => !before.has(m.id));
      if (fresh) await moveMedia(fresh.url, index);
      onChange(await removeMedia(oldUrl));
      notify(file.type.startsWith('video/') ? 'Vidéo remplacée.' : 'Photo remplacée.');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  async function makeMain(url: string) {
    setBusy(url);
    setError(undefined);
    try {
      onChange(await moveMedia(url, 0));
      notify('Photo principale changée : elle s’affiche sur la carte et la page publique.');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <h2 className={styles.cardTitle}>Photos et vidéos</h2>
      <p className={styles.muted}>
        La <strong>photo principale</strong> s’affiche sur la carte du catalogue et sur la page
        publique.
      </p>
      {error && <Notice tone="danger" title={error} />}
      {product.media.length === 0 ? (
        <p className={styles.muted}>Aucune photo ni vidéo pour l’instant.</p>
      ) : (
        <ul className={styles.gallery}>
          {product.media.map((m, i) => {
            const isMain = m.id === firstImage?.id;
            return (
              <li
                key={m.id}
                className={isMain ? `${styles.media} ${styles.mediaMain}` : styles.media}
              >
                <span className={styles.mediaFrame}>
                  {m.kind === 'image' ? (
                    <img src={m.url} alt={`Photo ${i + 1} de ${product.name}`} loading="lazy" />
                  ) : (
                    <video src={m.url} controls muted preload="metadata">
                      <track kind="captions" />
                    </video>
                  )}
                  {isMain && <span className={styles.mainBadge}>Photo principale</span>}
                </span>
                <span className={styles.mediaInfo}>
                  {m.kind === 'image' ? 'Photo' : 'Vidéo'} {i + 1}
                  {m.size_bytes !== null && ` · ${formatSize(m.size_bytes)}`}
                </span>
                <span className={styles.mediaActions}>
                  {m.kind === 'image' && !isMain && (
                    <button
                      type="button"
                      className={styles.textButton}
                      disabled={busy !== null}
                      onClick={() => void makeMain(m.url)}
                    >
                      Mettre en principale
                    </button>
                  )}
                  <label className={styles.textButton}>
                    {busy === m.url ? 'Envoi…' : 'Remplacer'}
                    <input
                      type="file"
                      className={styles.visuallyHidden}
                      accept={m.kind === 'image' ? 'image/jpeg,image/png,image/webp' : 'video/mp4'}
                      disabled={busy !== null}
                      aria-label={`Remplacer ${m.kind === 'image' ? 'la photo' : 'la vidéo'} ${i + 1}`}
                      onChange={(e) => {
                        void replace(i, m.url, e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <ConfirmAction
                    label="Retirer"
                    variant="secondary"
                    question={<p>Retirer ce média du produit ?</p>}
                    confirmLabel="Oui, retirer"
                    onConfirm={async () => onChange(await removeMedia(m.url))}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <label className={styles.addMedia}>
        <span className={styles.addMediaIcon} aria-hidden="true">
          +
        </span>
        <span>
          <strong>{busy === 'add' ? 'Envoi en cours…' : 'Ajouter des photos ou vidéos'}</strong>
          <small>Photo JPG, PNG ou WebP (10 Mo max.) · vidéo MP4 (100 Mo max.)</small>
        </span>
        <input
          type="file"
          multiple
          className={styles.visuallyHidden}
          accept="image/jpeg,image/png,image/webp,video/mp4"
          disabled={busy !== null}
          onChange={(e) => {
            void add(e.target.files);
            e.target.value = '';
          }}
        />
      </label>
    </Card>
  );
}
