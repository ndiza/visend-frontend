import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Spinner } from './Spinner';

describe('Spinner', () => {
  it('est annoncé comme un statut, avec le texte « Chargement… » pour les lecteurs d’écran', () => {
    render(<Spinner />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Chargement…');
  });

  it('accepte un texte différent, toujours exposé aux lecteurs d’écran', () => {
    render(<Spinner label="Envoi en cours…" />);
    expect(screen.getByRole('status')).toHaveTextContent('Envoi en cours…');
  });
});
