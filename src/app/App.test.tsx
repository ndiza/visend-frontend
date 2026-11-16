import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { App } from './App';

describe('App (écran technique provisoire)', () => {
  it('affiche un titre principal accessible', () => {
    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'VISEND' })).toBeInTheDocument();
  });

  it('expose une région principale', () => {
    render(<App />);

    expect(screen.getByRole('main')).toBeInTheDocument();
  });
});
