import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../app/routes';
import { mockApi } from '../test/api-mock';
import { MANAGE } from './adminNav';
import { STAFF_PATHS } from '../features/admin/role';

// Plan de test B8 (accès aux pages de gestion admin sur téléphone).
//
// jsdom ne connaît pas la largeur réelle de la fenêtre : on ne peut donc pas simuler "<900px"
// directement. On vérifie plutôt ce que le plan demande explicitement pour B8-01 : un point
// d'accès mobile doit exister DANS LE DOM, « indépendamment du CSS qui le masque ou non à
// grande largeur ». Aujourd'hui, les liens de MANAGE n'existent qu'une seule fois : dans le
// menu « Gestion » de la colonne de gauche (masquée en-dessous de 900px par CSS, sans aucun
// remplaçant). Le bas de page mobile (nav "Navigation admin") ne contient que les 4-5 onglets
// principaux, jamais MANAGE. Ce test cherche donc un DEUXIÈME point d'accès (un lien vers la
// même page, hors de la colonne de gauche) : il échoue aujourd'hui, à juste titre, puisqu'il
// n'existe pas encore.

const ADMIN = { id: 'a', role: 'admin', username: 'fondateur' };
const STAFF = { id: 's', role: 'staff', username: 'employe1', full_name: 'Employé Un' };

function renderAdmin(path = '/admin') {
  mockApi({ 'GET /auth/me': { status: 200, body: ADMIN } });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

function renderStaff(path = '/admin') {
  mockApi({ 'GET /auth/me': { status: 200, body: STAFF } });
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Admin : accès mobile aux pages de gestion (B8)', () => {
  it('B8-01 : chaque page de MANAGE a un point d’accès en dehors du menu de gauche', async () => {
    renderAdmin();
    await screen.findByRole('navigation', { name: 'Menu de gestion' }); // la colonne existe

    const sideMenu = screen.getByRole('navigation', { name: 'Menu de gestion' });

    const missing: string[] = [];
    for (const item of MANAGE) {
      const allLinksToThisPage = screen
        .getAllByRole('link')
        .filter((link) => link.getAttribute('href') === item.to);
      // Au moins un lien doit exister EN DEHORS du menu de gauche (point d'accès mobile).
      const hasExtraAccessPoint = allLinksToThisPage.some((link) => !sideMenu.contains(link));
      if (!hasExtraAccessPoint) missing.push(item.to);
    }

    expect(missing).toEqual([]); // liste des pages sans point d'accès mobile, pour le diagnostic
  });

  it('B8-02 : un employé ne voit, dans ce point d’accès mobile, que les pages autorisées', async () => {
    renderStaff();
    await screen.findByRole('navigation', { name: 'Menu de gestion' });
    const sideMenu = screen.getByRole('navigation', { name: 'Menu de gestion' });

    const allowed = MANAGE.filter((item) => STAFF_PATHS.includes(item.to));
    const forbidden = MANAGE.filter((item) => !STAFF_PATHS.includes(item.to));

    for (const item of allowed) {
      const links = screen
        .getAllByRole('link')
        .filter((link) => link.getAttribute('href') === item.to);
      const outsideSideMenu = links.some((link) => !sideMenu.contains(link));
      expect(outsideSideMenu, `${item.to} devrait avoir un accès mobile`).toBe(true);
    }
    for (const item of forbidden) {
      const links = screen
        .getAllByRole('link')
        .filter((link) => link.getAttribute('href') === item.to);
      expect(links.length, `${item.to} ne doit être visible nulle part pour un employé`).toBe(0);
    }
  });
});
