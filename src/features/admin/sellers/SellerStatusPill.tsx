import type { SellerStatus } from '../../auth/api';
import styles from '../Admin.module.css';

const LABELS: Record<SellerStatus, [string, string | undefined]> = {
  pending_review: ['À valider', styles.wait],
  approved: ['Validé', styles.good],
  rejected: ['Refusé', styles.bad],
  suspended: ['Suspendu', styles.bad],
};

export function SellerStatusPill({ status }: { status: SellerStatus }) {
  const [label, tone] = LABELS[status];
  return <span className={`${styles.pill} ${tone ?? ''}`}>{label}</span>;
}
