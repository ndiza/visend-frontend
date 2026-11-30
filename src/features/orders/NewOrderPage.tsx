import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';

import { ApiError } from '../../shared/api/client';
import { formatXof } from '../../shared/lib/money';
import { omit } from '../../shared/lib/omit';
import { Button, Card, Checkbox, Notice, TextField } from '../../shared/ui';
import { focusFirstInvalid } from '../../shared/ui/focus';
import { formatInternational, PHONE_PREFIX, phoneProblem, toInternational } from '../auth/phone';
import { coverUrl, fetchProducts } from '../catalog/api';
import type { Product } from '../catalog/api';
import { renewUrl } from '../seller/contact';
import { subscriptionGate } from '../seller/ordering';
import { useSeller } from '../seller/SellerContext';
import { createOrder, fetchCities, fetchQuote } from './api';
import type { CreatedOrder, CustomerInput, DeliveryCity, LineRequest, Quote } from './api';
import styles from './NewOrder.module.css';

type Step = 1 | 2 | 3;
type CustomerErrors = Partial<
  Record<'name' | 'phone' | 'phone_2' | 'address' | 'landmark' | 'city', string>
>;

const EMPTY_CUSTOMER: CustomerInput = {
  name: '',
  phone: '',
  address: '',
  landmark: '',
  phone_2: '',
  comment: '',
  preferred_delivery_slot: '',
};

const STEPS = ['Produits', 'Client', 'Récapitulatif'] as const;

/**
 * SC-14 : nouvelle commande en 3 étapes. Les montants (total à annoncer, transport, commission)
 * viennent du devis calculé par l'API ; la commande est envoyée avec une clé d'idempotence.
 */
export function NewOrderPage() {
  const { me, access } = useSeller();
  const [params] = useSearchParams();
  const initial = params.get('produit');
  const [step, setStep] = useState<Step>(1);
  const [lines, setLines] = useState<LineRequest[]>(
    initial ? [{ product_id: initial, quantity: 1 }] : [],
  );
  const [cityId, setCityId] = useState<number | null>(null);
  const [cities, setCities] = useState<DeliveryCity[] | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string>();
  const [customer, setCustomer] = useState<CustomerInput>(EMPTY_CUSTOMER);
  const [errors, setErrors] = useState<CustomerErrors>({});
  const [stepError, setStepError] = useState<string>();
  const [sending, setSending] = useState(false);
  // Le vendeur appelle son client avant d'envoyer la commande ; la case est obligatoire.
  const [confirmed, setConfirmed] = useState(false);
  const [confirmError, setConfirmError] = useState<string>();
  const [created, setCreated] = useState<CreatedOrder | null>(null);
  // Une clé par brouillon : un nouvel essai après une coupure ne crée pas de doublon.
  const idempotencyKey = useRef(crypto.randomUUID());

  useEffect(() => {
    fetchCities()
      .then(setCities)
      .catch(() => setCities([]));
  }, []);

  // Devis recalculé par le serveur à chaque changement de produits, de quantités ou de ville.
  useEffect(() => {
    if (lines.length === 0) return;
    let active = true;
    const timer = setTimeout(() => {
      fetchQuote(lines, cityId)
        .then((data) => {
          if (!active) return;
          setQuote(data);
          setQuoteError(undefined);
        })
        .catch((error: unknown) => {
          if (!active) return;
          if (error instanceof ApiError && error.code === 'unknown_product') {
            const gone = (error.details.products as string[] | undefined) ?? [];
            setLines((current) => current.filter((l) => !gone.includes(l.product_id)));
            setQuoteError('Un produit n’est plus disponible : il a été retiré de la commande.');
          } else {
            setQuoteError('Impossible de calculer le total. Vérifiez votre connexion.');
          }
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [lines, cityId]);

  const shownQuote = lines.length > 0 ? quote : null;
  const shortages = shownQuote?.shortages ?? {};

  const gate = subscriptionGate(access);
  if (gate) return <Navigate to={gate} replace />; // DEC-119 : abonnement requis
  if (!access.can_order) {
    const renew = renewUrl(me, access.level);
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Nouvelle commande</h1>
        <Notice tone="warning" title="Vous ne pouvez pas commander pour le moment">
          {access.reason === 'subscription_expired' ? (
            <>
              Votre abonnement a expiré.{' '}
              {renew && (
                <a href={renew} target="_blank" rel="noopener noreferrer">
                  Renouveler
                </a>
              )}
            </>
          ) : access.reason === 'account_pending_review' ? (
            'Vous pourrez commander dès la validation de votre compte.'
          ) : (
            'Consultez l’accueil pour en savoir plus.'
          )}
        </Notice>
        <Link to="/app" className={styles.textLink}>
          Retour à l’accueil
        </Link>
      </div>
    );
  }

  if (created) return <OrderSent order={created} />;

  function setQuantity(productId: string, quantity: number) {
    setStepError(undefined);
    setLines((current) =>
      quantity < 1
        ? current.filter((l) => l.product_id !== productId)
        : current.map((l) => (l.product_id === productId ? { ...l, quantity } : l)),
    );
  }

  function addProduct(product: Product) {
    setStepError(undefined);
    setLines((current) =>
      current.some((l) => l.product_id === product.id)
        ? current
        : [...current, { product_id: product.id, quantity: 1 }],
    );
  }

  function nextFromProducts() {
    if (lines.length === 0) {
      setStepError('Ajoutez au moins un produit.');
      return;
    }
    if (Object.keys(shortages).length > 0) {
      setStepError('Réduisez les quantités en rupture avant de continuer.');
      return;
    }
    setStepError(undefined);
    setStep(2);
  }

  function nextFromCustomer() {
    const found: CustomerErrors = {};
    if (!customer.name.trim()) found.name = 'Indiquez le nom du client.';
    const phone = phoneProblem(customer.phone);
    if (phone) found.phone = customer.phone.trim() ? phone : 'Indiquez le numéro du client.';
    if (customer.phone_2.trim()) {
      const second = phoneProblem(customer.phone_2);
      if (second) found.phone_2 = second;
    }
    if (cityId === null) found.city = 'Choisissez la ville de livraison.';
    if (!customer.address.trim()) found.address = 'Indiquez le quartier ou l’adresse.';
    if (!customer.landmark.trim()) found.landmark = 'Indiquez un point de repère pour le livreur.';
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    setStep(3);
  }

  async function send() {
    if (sending || cityId === null) return;
    if (!confirmed) {
      setConfirmError('Appelez le client et cochez la case avant d’envoyer la commande.');
      return;
    }
    setSending(true);
    setStepError(undefined);
    try {
      const order = await createOrder(
        {
          items: lines,
          delivery_city_id: cityId,
          client_confirmed: true,
          customer: {
            ...customer,
            name: customer.name.trim(),
            phone: toInternational(customer.phone),
            phone_2: customer.phone_2.trim() ? toInternational(customer.phone_2) : '',
          },
        },
        idempotencyKey.current,
      );
      setCreated(order);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'insufficient_stock') {
        setStep(1);
        setStepError('Le stock a changé entre-temps. Vérifiez les quantités.');
        setLines((current) => [...current]); // recalcule le devis et ses ruptures
      } else if (error instanceof ApiError && error.code === 'ordering_not_allowed') {
        setStepError('Vous ne pouvez plus commander pour le moment. Consultez l’accueil.');
      } else {
        setStepError(
          'La commande n’a pas pu être envoyée. Réessayez : elle ne sera pas créée deux fois.',
        );
      }
    } finally {
      setSending(false);
    }
  }

  const update = (field: keyof CustomerInput) => (value: string) => {
    setCustomer((c) => ({ ...c, [field]: value }));
    setErrors((e) => (field in e ? omit(e, field as keyof CustomerErrors) : e));
  };

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>Nouvelle commande</h1>
        <ol className={styles.steps} aria-label="Étapes">
          {STEPS.map((label, index) => (
            <li
              key={label}
              className={index + 1 === step ? styles.current : index + 1 < step ? styles.done : ''}
              aria-current={index + 1 === step ? 'step' : undefined}
            >
              <span>{index + 1}</span> {label}
            </li>
          ))}
        </ol>
      </header>

      {quoteError && <Notice tone="warning" title={quoteError} />}
      {stepError && <Notice tone="danger" title={stepError} />}

      {step === 1 && (
        <ProductsStep
          lines={lines}
          quote={shownQuote}
          onQuantity={setQuantity}
          onAdd={addProduct}
        />
      )}

      {step === 2 && (
        <CustomerStep
          customer={customer}
          errors={errors}
          cities={cities}
          cityId={cityId}
          onCity={(id) => {
            setCityId(id);
            setErrors((e) => omit(e, 'city'));
          }}
          update={update}
        />
      )}

      {step === 3 && (
        <>
          <SummaryStep quote={shownQuote} customer={customer} />
          <Checkbox
            checked={confirmed}
            error={confirmError}
            onChange={(value) => {
              setConfirmed(value);
              setConfirmError(undefined);
            }}
          >
            J’ai appelé le client, il confirme
          </Checkbox>
        </>
      )}

      <div className={styles.ctaBar}>
        {step > 1 && (
          <button
            type="button"
            className={styles.backButton}
            aria-label="Retour à l’étape précédente"
            onClick={() => setStep((s) => (s - 1) as Step)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M19 12H6M11 6l-6 6 6 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
        {step === 1 && (
          <Button arrow onClick={nextFromProducts}>
            Continuer
          </Button>
        )}
        {step === 2 && (
          <Button arrow onClick={nextFromCustomer}>
            Voir le récapitulatif
          </Button>
        )}
        {step === 3 && (
          <Button arrow aria-busy={sending} onClick={() => void send()}>
            {sending ? 'Envoi…' : 'Envoyer la commande'}
          </Button>
        )}
      </div>
    </div>
  );
}

function ProductsStep({
  lines,
  quote,
  onQuantity,
  onAdd,
}: {
  lines: LineRequest[];
  quote: Quote | null;
  onQuantity: (productId: string, quantity: number) => void;
  onAdd: (product: Product) => void;
}) {
  const [picking, setPicking] = useState(lines.length === 0);
  const byId = useMemo(() => new Map(quote?.lines.map((l) => [l.product_id, l])), [quote]);

  return (
    <section className={styles.section} aria-labelledby="products-title">
      <h2 id="products-title" className={styles.sectionTitle}>
        Produits
      </h2>
      {lines.length === 0 && <p className={styles.muted}>Aucun produit pour le moment.</p>}
      <ul className={styles.lines}>
        {lines.map((line) => {
          const detail = byId.get(line.product_id);
          const shortage = quote?.shortages[line.product_id];
          return (
            <li key={line.product_id} className={styles.line}>
              <div className={styles.lineInfo}>
                <strong>{detail?.product_name ?? 'Chargement…'}</strong>
                {detail && (
                  <span className={styles.muted}>
                    {formatXof(detail.unit_price_xof)} · commission{' '}
                    {formatXof(detail.unit_commission_xof)}
                  </span>
                )}
                {shortage && (
                  <span className={styles.shortage} role="alert">
                    Stock insuffisant : {shortage.available} disponible
                    {shortage.available > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <div className={styles.stepper}>
                <button
                  type="button"
                  aria-label={`Retirer un exemplaire de ${detail?.product_name ?? 'ce produit'}`}
                  onClick={() => onQuantity(line.product_id, line.quantity - 1)}
                >
                  −
                </button>
                <span aria-live="polite">{line.quantity}</span>
                <button
                  type="button"
                  aria-label={`Ajouter un exemplaire de ${detail?.product_name ?? 'ce produit'}`}
                  onClick={() => onQuantity(line.product_id, line.quantity + 1)}
                >
                  +
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {quote && lines.length > 0 && (
        <dl className={styles.subtotal}>
          <div>
            <dt>Prix des produits</dt>
            <dd>{formatXof(quote.products_xof)}</dd>
          </div>
          <div>
            <dt>Votre commission</dt>
            <dd className={styles.commission}>{formatXof(quote.expected_commission_xof)}</dd>
          </div>
        </dl>
      )}

      {picking ? (
        <ProductPicker
          inCart={new Set(lines.map((l) => l.product_id))}
          onAdd={onAdd}
          onClose={() => setPicking(false)}
        />
      ) : (
        <Button variant="secondary" onClick={() => setPicking(true)}>
          + Ajouter un produit
        </Button>
      )}
    </section>
  );
}

function ProductPicker({
  inCart,
  onAdd,
  onClose,
}: {
  inCart: Set<string>;
  onAdd: (product: Product) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      fetchProducts({ search: query.trim(), available: true })
        .then((page) => {
          if (active) setProducts(page.results);
        })
        .catch(() => {
          if (active) setProducts([]);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <Card className={styles.picker}>
      <div className={styles.pickerHead}>
        <strong>Ajouter un produit</strong>
        <button type="button" className={styles.textButton} onClick={onClose}>
          Fermer
        </button>
      </div>
      <label className={styles.search}>
        <span className={styles.visuallyHidden}>Rechercher un produit à ajouter</span>
        <input
          type="search"
          placeholder="Nom du produit"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {products === null ? (
        <p className={styles.muted} role="status">
          Chargement…
        </p>
      ) : products.length === 0 ? (
        <p className={styles.muted}>Aucun produit en stock ne correspond.</p>
      ) : (
        <ul className={styles.pickList}>
          {products.map((product) => {
            const cover = coverUrl(product);
            const added = inCart.has(product.id);
            return (
              <li key={product.id}>
                {cover ? (
                  <img src={cover} alt="" loading="lazy" />
                ) : (
                  <span className={styles.noThumb} />
                )}
                <span className={styles.pickInfo}>
                  <strong>{product.name}</strong>
                  <span className={styles.muted}>
                    {formatXof(product.price_xof)} · {product.stock_available} en stock
                  </span>
                </span>
                <button
                  type="button"
                  className={styles.addButton}
                  disabled={added}
                  aria-label={added ? `${product.name} est déjà ajouté` : `Ajouter ${product.name}`}
                  onClick={() => onAdd(product)}
                >
                  {added ? 'Ajouté' : 'Ajouter'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function CustomerStep({
  customer,
  errors,
  cities,
  cityId,
  onCity,
  update,
}: {
  customer: CustomerInput;
  errors: CustomerErrors;
  cities: DeliveryCity[] | null;
  cityId: number | null;
  onCity: (id: number | null) => void;
  update: (field: keyof CustomerInput) => (value: string) => void;
}) {
  return (
    <section className={styles.section} aria-labelledby="customer-title">
      <h2 id="customer-title" className={styles.sectionTitle}>
        Client à livrer
      </h2>
      <Card>
        <TextField
          label="Nom du client"
          autoComplete="off"
          value={customer.name}
          error={errors.name}
          onChange={(e) => update('name')(e.target.value)}
        />
        <TextField
          label="Téléphone du client"
          type="tel"
          inputMode="numeric"
          prefix={PHONE_PREFIX}
          placeholder="77 000 00 01"
          value={customer.phone}
          error={errors.phone}
          onChange={(e) => update('phone')(e.target.value)}
        />
        <div className={styles.field}>
          <label htmlFor="city" className={styles.label}>
            Quartier (Dakar) ou ville de livraison
          </label>
          <select
            id="city"
            className={styles.select}
            value={cityId ?? ''}
            aria-invalid={errors.city ? true : undefined}
            aria-describedby={errors.city ? 'city-error' : undefined}
            onChange={(e) => onCity(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">
              {cities === null ? 'Chargement…' : 'Choisir un quartier ou une ville'}
            </option>
            {([true, false] as const).map((inDakar) => {
              const group = cities?.filter((city) => city.is_dakar === inDakar) ?? [];
              return group.length === 0 ? null : (
                <optgroup key={String(inDakar)} label={inDakar ? 'Dakar' : 'Hors de Dakar'}>
                  {group.map((city) => (
                    <option key={city.id} value={city.id}>
                      {`${city.name} · livraison ${formatXof(city.transport_fee_xof)}`}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
          {errors.city && (
            <span id="city-error" className={styles.error}>
              {errors.city}
            </span>
          )}
        </div>
        <TextField
          label="Quartier ou adresse"
          value={customer.address}
          error={errors.address}
          onChange={(e) => update('address')(e.target.value)}
        />
        <TextField
          label="Point de repère"
          hint="Ce qui aide le livreur à trouver le client : mosquée, pharmacie, école…"
          value={customer.landmark}
          error={errors.landmark}
          onChange={(e) => update('landmark')(e.target.value)}
        />
      </Card>
      <Card>
        <TextField
          label="Deuxième téléphone"
          optional
          type="tel"
          inputMode="numeric"
          prefix={PHONE_PREFIX}
          value={customer.phone_2}
          error={errors.phone_2}
          onChange={(e) => update('phone_2')(e.target.value)}
        />
        <TextField
          label="Créneau de livraison souhaité"
          optional
          placeholder="Par exemple : après 17 h"
          value={customer.preferred_delivery_slot}
          onChange={(e) => update('preferred_delivery_slot')(e.target.value)}
        />
        <TextField
          label="Commentaire pour la livraison"
          optional
          value={customer.comment}
          onChange={(e) => update('comment')(e.target.value)}
        />
      </Card>
    </section>
  );
}

function SummaryStep({ quote, customer }: { quote: Quote | null; customer: CustomerInput }) {
  if (!quote?.city) {
    return (
      <p className={styles.muted} role="status">
        Calcul du total…
      </p>
    );
  }
  const dakar = quote.city.is_dakar;
  return (
    <section className={styles.section} aria-labelledby="summary-title">
      <h2 id="summary-title" className={styles.visuallyHidden}>
        Récapitulatif
      </h2>

      <Card className={styles.announce}>
        <span className={styles.eyebrow}>Total à annoncer au client</span>
        <p className={styles.big}>{formatXof(quote.to_announce_xof)}</p>
        <p className={styles.announceNote}>
          {dakar
            ? `Payé en espèces à la livraison : produits ${formatXof(quote.products_xof)} + livraison ${formatXof(quote.transport_xof ?? 0)}.`
            : `Payé à la réception par Wave ou Orange Money : produits ${formatXof(quote.products_xof)} + livraison ${formatXof(quote.transport_xof ?? 0)}.`}
        </p>
      </Card>

      <Card>
        <ul className={styles.summaryLines}>
          {quote.lines.map((line) => (
            <li key={line.product_id}>
              <span>
                {line.quantity} × {line.product_name}
              </span>
              <span>{formatXof(line.price_xof)}</span>
            </li>
          ))}
        </ul>
        <dl className={`${styles.subtotal} ${styles.plain}`}>
          <div>
            <dt>Livraison ({quote.city.name})</dt>
            <dd>{formatXof(quote.transport_xof ?? 0)}</dd>
          </div>
          <div>
            <dt>Votre commission attendue</dt>
            <dd className={styles.commission}>{formatXof(quote.expected_commission_xof)}</dd>
          </div>
        </dl>
      </Card>

      <Card>
        <dl className={styles.customerRecap}>
          <div>
            <dt>Client</dt>
            <dd>{customer.name}</dd>
          </div>
          <div>
            <dt>Téléphone</dt>
            <dd>{formatInternational(toInternational(customer.phone))}</dd>
          </div>
          <div>
            <dt>Livraison</dt>
            <dd>
              {customer.address}, {quote.city.name} · {customer.landmark}
            </dd>
          </div>
          {customer.preferred_delivery_slot && (
            <div>
              <dt>Créneau souhaité</dt>
              <dd>{customer.preferred_delivery_slot}</dd>
            </div>
          )}
        </dl>
      </Card>

      <p className={styles.muted}>
        Vous pourrez annuler tant que la commande n’est pas en préparation.
      </p>
    </section>
  );
}

function OrderSent({ order }: { order: CreatedOrder }) {
  const navigate = useNavigate();
  return (
    <div className={styles.page}>
      <div className={styles.sent}>
        <span className={styles.check} aria-hidden="true">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
            <path
              d="m5 12.5 4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <h1 className={styles.title}>Commande envoyée</h1>
        <p className={styles.muted}>
          Access Digital Groupe prépare la livraison pour {order.customer.name} à{' '}
          {order.delivery.city}.
        </p>
      </div>
      <Card className={styles.announce}>
        <span className={styles.eyebrow}>À annoncer au client</span>
        <p className={styles.big}>{formatXof(order.totals.to_announce_xof)}</p>
        <p className={styles.announceNote}>
          Votre commission attendue : {formatXof(order.totals.expected_commission_xof)}
        </p>
      </Card>
      <Button arrow onClick={() => void navigate('/app/commandes')}>
        Voir mes commandes
      </Button>
      <Button variant="secondary" onClick={() => void navigate('/app/catalogue')}>
        Nouvelle commande
      </Button>
    </div>
  );
}
