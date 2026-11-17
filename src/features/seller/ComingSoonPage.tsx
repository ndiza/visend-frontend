import { Card } from '../../shared/ui';
import styles from './SellerPages.module.css';

/** Onglet dont l'écran n'est pas encore construit. */
export function ComingSoonPage({ title }: { title: string }) {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{title}</h1>
      <Card>
        <p className={styles.muted}>Cet écran arrive bientôt.</p>
      </Card>
    </div>
  );
}
