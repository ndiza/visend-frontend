import { formatXof } from '../../shared/lib/money';
import type { JournalEntry } from './api';
import { paymentMethodLabel } from './subscriptionText';

const CHOICES: Record<string, string> = {
  send_rest: 'envoyer le reste',
  cancel: 'annuler toute la commande',
};

const OUTCOMES: Record<string, string> = {
  delivered: 'livrée',
  refused: 'refus total',
  unreachable: 'client absent ou injoignable',
  other: 'autre',
};

/** Détails utiles d'une ligne : montants, référence, quantités, motif (DEC-97). */
export function describeEntry(entry: JournalEntry): string[] {
  const a = entry.after;
  const out: string[] = [];
  const amount = (a.amount_xof ?? a.amount_collected_xof) as number | undefined;
  if (typeof amount === 'number') out.push(formatXof(amount));
  if (typeof a.reference === 'string' && a.reference) out.push(`réf. ${a.reference}`);
  if (typeof a.provider === 'string') out.push(paymentMethodLabel(a.provider));
  if (typeof a.outcome === 'string' && a.outcome) out.push(OUTCOMES[a.outcome] ?? a.outcome);
  for (const key of ['kept', 'returned', 'missing'] as const) {
    const map = a[key];
    if (map && typeof map === 'object') {
      const parts = Object.entries(map as Record<string, number>).map(
        ([name, n]) => `${name} × ${n}`,
      );
      const label = { kept: 'gardés', returned: 'revenus', missing: 'manquants' }[key];
      if (parts.length) out.push(`${label} : ${parts.join(', ')}`);
    }
  }
  if (typeof a.choice === 'string') out.push(`choix : ${CHOICES[a.choice] ?? a.choice}`);
  if (entry.action === 'product.units_missing' && typeof a.quantity === 'number')
    out.push(`${a.quantity} introuvable(s), commande de ${String(a.order_customer)}`);
  const fee = a.transport_fee_xof;
  if (typeof fee === 'number') {
    const was = entry.before.transport_fee_xof;
    out.push(
      typeof was === 'number'
        ? `tarif ${formatXof(was)} → ${formatXof(fee)}`
        : `tarif ${formatXof(fee)}`,
    );
  }
  if (typeof a.note === 'string' && a.note) out.push(`motif : ${a.note}`);
  if (typeof a.level === 'number' && typeof a.months === 'number')
    out.push(`niveau ${a.level}, ${a.months} mois`);
  if (typeof a.delta === 'number')
    out.push(`${a.delta > 0 ? '+' : ''}${a.delta} (stock : ${String(a.stock)})`);
  if (typeof a.wave === 'string')
    out.push(`Wave ${a.wave || '—'}, Orange Money ${String(a.orange_money) || '—'}`);
  return out;
}
