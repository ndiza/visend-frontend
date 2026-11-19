import { useState } from 'react';

import { ApiError } from '../../../shared/api/client';
import { Button, Card, Notice, TextField } from '../../../shared/ui';
import { createCategory, deleteCategory, updateCategory } from '../api';
import type { AdminCategory } from '../api';
import styles from '../Admin.module.css';
import { ConfirmAction } from '../Confirm';

/**
 * Catégories du catalogue (DEC-114) : l'admin les crée, les renomme, change leur ordre et les
 * supprime. Supprimer une catégorie ne supprime aucun produit : ils passent dans « Autres ».
 */
export function CategoriesPanel({
  categories,
  onChange,
}: {
  categories: AdminCategory[];
  onChange: () => void;
}) {
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string>();

  const message = (err: unknown) =>
    err instanceof ApiError ? err.message : 'L’enregistrement n’a pas abouti.';

  async function add() {
    if (!name.trim()) {
      setError('Indiquez le nom de la catégorie.');
      return;
    }
    try {
      const last = categories.at(-1)?.position ?? 0;
      await createCategory({ name: name.trim(), position: last + 10 });
      setName('');
      setError(undefined);
      onChange();
    } catch (err) {
      setError(message(err));
    }
  }

  async function rename() {
    if (!editing) return;
    try {
      await updateCategory(editing.id, { name: editing.name.trim() });
      setEditing(null);
      setError(undefined);
      onChange();
    } catch (err) {
      setError(message(err));
    }
  }

  // Monter ou descendre : on échange la position avec la voisine.
  async function move(index: number, direction: -1 | 1) {
    const a = categories[index];
    const b = categories[index + direction];
    if (!a || !b) return;
    const [pa, pb] =
      a.position === b.position ? [b.position + direction, a.position] : [b.position, a.position];
    try {
      await updateCategory(a.id, { position: pa });
      await updateCategory(b.id, { position: pb });
      onChange();
    } catch (err) {
      setError(message(err));
    }
  }

  return (
    <Card>
      <details className={styles.categories}>
        <summary>
          <strong>Catégories</strong>
          <span className={styles.muted}>
            {categories.length} rayon{categories.length > 1 ? 's' : ''} · les produits sans
            catégorie sont dans « Autres »
          </span>
        </summary>

        {error && <Notice tone="danger" title={error} />}

        <ul className={styles.categoryList}>
          {categories.map((c, i) => (
            <li key={c.id}>
              {editing?.id === c.id ? (
                <div className={styles.categoryEdit}>
                  <TextField
                    label={`Nouveau nom pour « ${c.name} »`}
                    value={editing.name}
                    onChange={(e) => setEditing({ id: c.id, name: e.target.value })}
                  />
                  <div className={styles.categoryActions}>
                    <Button onClick={() => void rename()}>Enregistrer</Button>
                    <Button variant="secondary" onClick={() => setEditing(null)}>
                      Annuler
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <span className={styles.categoryName}>
                    <strong>{c.name}</strong>
                    <span className={styles.muted}>
                      {c.product_count} produit{c.product_count > 1 ? 's' : ''}
                    </span>
                  </span>
                  <span className={styles.categoryActions}>
                    <button
                      type="button"
                      className={styles.iconButton}
                      disabled={i === 0}
                      aria-label={`Monter « ${c.name} »`}
                      onClick={() => void move(i, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={styles.iconButton}
                      disabled={i === categories.length - 1}
                      aria-label={`Descendre « ${c.name} »`}
                      onClick={() => void move(i, 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={styles.textButton}
                      onClick={() => setEditing({ id: c.id, name: c.name })}
                    >
                      Renommer
                    </button>
                    <ConfirmAction
                      label="Supprimer"
                      variant="secondary"
                      question={
                        c.product_count > 0
                          ? `Supprimer « ${c.name} » ? Ses ${c.product_count} produits passeront dans « Autres ». Aucun produit n’est supprimé.`
                          : `Supprimer « ${c.name} » ?`
                      }
                      confirmLabel="Oui, supprimer"
                      onConfirm={async () => {
                        await deleteCategory(c.id);
                        onChange();
                      }}
                    />
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>

        <div className={styles.categoryAdd}>
          <TextField
            label="Nouvelle catégorie"
            placeholder="Par exemple : Objets connectés"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button variant="secondary" onClick={() => void add()}>
            Ajouter
          </Button>
        </div>
      </details>
    </Card>
  );
}
