import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { apiError, mockApi, seller, sellerSpace } from '../../test/api-mock';
import { nextPathFor } from './api';
import type { Me } from './api';
import { phoneDigits, phoneProblem, toInternational } from './phone';

function renderAt(path: string, state?: unknown) {
  const [pathname = path, query] = path.split('?');
  return render(
    <MemoryRouter initialEntries={[{ pathname, search: query ? `?${query}` : '', state }]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** DEC-89 : aucun code interne (DEC-12, PD-08, SC-02…) n'apparaît à l'écran. */
const INTERNAL_CODE = /\b(DEC|PD|SC|ADR|AU|BL|L)-\d+/;
const expectNoInternalCode = () => expect(document.body.textContent).not.toMatch(INTERNAL_CODE);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('nextPathFor (aiguillage après connexion)', () => {
  it('envoie le vendeur dans son espace et l’équipe dans l’admin', () => {
    expect(nextPathFor(seller() as Me)).toBe('/app');
    expect(nextPathFor({ id: 'x', role: 'admin', username: 'admin' })).toBe('/admin');
  });
});

describe('Téléphone avec préfixe +221', () => {
  it('garde les 9 chiffres, même collés avec l’indicatif', () => {
    expect(phoneDigits('77 000 00 01')).toBe('770000001');
    expect(phoneDigits('+221 77 000 00 01')).toBe('770000001');
    expect(toInternational('77-000-00-01')).toBe('+221770000001');
  });

  it('explique ce qui ne va pas', () => {
    expect(phoneProblem('')).toBe('Indiquez votre numéro de téléphone.');
    expect(phoneProblem('77 000')).toMatch(/9 chiffres/);
    expect(phoneProblem('770000001')).toBeUndefined();
  });
});

describe('SC-02 Inscription', () => {
  function fill() {
    type('Nom complet', 'Awa Diop');
    type('E-mail', 'awa@example.com');
    type('Téléphone WhatsApp', '77 000 00 01');
    type('Mot de passe', 'Kx7#pQ2m');
    type('Confirmer le mot de passe', 'Kx7#pQ2m');
    fireEvent.click(screen.getByLabelText(/J’accepte les/));
  }
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));

  it('demande nom, e-mail, WhatsApp et mot de passe, sans pièce d’identité ni code interne', () => {
    mockApi({});
    renderAt('/inscription');

    expect(screen.getByLabelText('E-mail')).toHaveAttribute('type', 'email');
    expect(screen.getByText('+221')).toBeVisible();
    expect(screen.getByLabelText('Téléphone WhatsApp')).toHaveAttribute('inputmode', 'numeric');
    expect(document.body.textContent).not.toMatch(/pièce d’identité|Particulier|Entreprise/);
    expect(screen.getByRole('link', { name: 'Accueil' })).toHaveAttribute('href', '/');
    expectNoInternalCode();
  });

  it('montre sous chaque champ ce qui manque, sans rien envoyer', () => {
    const calls = mockApi({});
    renderAt('/inscription');
    submit();

    expect(screen.getByText('Indiquez votre nom complet.')).toBeVisible();
    expect(screen.getByText('Indiquez votre numéro de téléphone.')).toBeVisible();
    expect(screen.getByText('Retapez votre mot de passe.')).toBeVisible();
    expect(screen.getByText('Cochez cette case pour créer votre compte.')).toBeVisible();
    expect(calls).toHaveLength(0);
  });

  it('refuse deux mots de passe différents', () => {
    const calls = mockApi({});
    renderAt('/inscription');
    fill();
    type('Confirmer le mot de passe', 'Autre-chose');
    submit();

    expect(screen.getByText('Les deux mots de passe ne sont pas identiques.')).toBeVisible();
    expect(calls).toHaveLength(0);
  });

  it('affiche et masque le mot de passe avec le bouton œil', () => {
    mockApi({});
    renderAt('/inscription');
    const [eye] = screen.getAllByRole('button', { name: 'Afficher le mot de passe' });
    fireEvent.click(eye!);

    expect(screen.getByLabelText('Mot de passe')).toHaveAttribute('type', 'text');
  });

  it('crée le compte (e-mail, numéro en +221) et renvoie vers la connexion (DEC-175)', async () => {
    const created = seller({ status: 'approved', email_verified: false, payout_set: false });
    const calls = mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/signup': { status: 201, body: created },
    });
    renderAt('/inscription');
    fill();
    submit();

    // Pas de connexion automatique : la page de connexion explique la suite.
    expect(
      await screen.findByText('Nous vous avons envoyé un e-mail', {}, { timeout: 5000 }),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeVisible();
    const signup = calls.find((c) => c.key === 'POST /auth/signup');
    expect(JSON.parse(signup?.init.body as string)).toEqual({
      full_name: 'Awa Diop',
      email: 'awa@example.com',
      phone: '+221770000001',
      password: 'Kx7#pQ2m',
      password_confirm: 'Kx7#pQ2m',
      accept_terms: true,
    });
  });

  it('signale un e-mail déjà inscrit sous le champ e-mail', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/signup': apiError(409, 'email_taken'),
    });
    renderAt('/inscription');
    fill();
    submit();

    expect(await screen.findByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'true');
  });

  it('signale un mot de passe refusé par le serveur (trop courant)', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/signup': apiError(400, 'weak_password'),
    });
    renderAt('/inscription');
    fill();
    submit();

    expect(await screen.findByLabelText('Mot de passe')).toHaveAttribute('aria-invalid', 'true');
  });

  it('affiche un message clair si le réseau tombe', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    renderAt('/inscription');
    fill();
    submit();

    expect(await screen.findByText(/Vérifiez votre réseau/)).toBeVisible();
  });

  it('ouvre la page des conditions générales d’utilisation et de vente', () => {
    mockApi({});
    renderAt('/conditions');
    expect(
      screen.getByRole('heading', { name: 'Conditions générales d’utilisation et de vente' }),
    ).toBeVisible();
    expectNoInternalCode();
  });
});

describe('SC-05 Connexion', () => {
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

  it('montre ce qui manque, sans code interne', () => {
    const calls = mockApi({});
    renderAt('/connexion');
    expectNoInternalCode();
    submit();

    expect(screen.getByText('Indiquez votre adresse e-mail.')).toBeVisible();
    expect(screen.getByText('Indiquez votre mot de passe.')).toBeVisible();
    expect(calls).toHaveLength(0);
  });

  it('propose le mot de passe oublié et le retour à l’accueil', () => {
    mockApi({});
    renderAt('/connexion');

    expect(screen.getByRole('link', { name: 'Mot de passe oublié ?' })).toHaveAttribute(
      'href',
      '/mot-de-passe-oublie',
    );
    expect(screen.getByRole('link', { name: 'Accueil' })).toHaveAttribute('href', '/');
  });

  it('affiche un message neutre si les identifiants sont faux', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/login': apiError(400, 'invalid_credentials'),
    });
    renderAt('/connexion');
    type('E-mail', 'awa@example.com');
    type('Mot de passe', 'faux');
    submit();

    expect(await screen.findByText('E-mail ou mot de passe incorrect.')).toBeVisible();
  });

  it('refuse une adresse pas encore confirmée, avec un bouton pour renvoyer l’e-mail (DEC-175)', async () => {
    const calls = mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/login': apiError(403, 'email_not_verified'),
      'POST /auth/email/resend': { status: 204 },
    });
    renderAt('/connexion');
    type('E-mail', 'awa@example.com');
    type('Mot de passe', 'Kx7#pQ2m');
    submit();

    expect(await screen.findByText('Confirmez d’abord votre adresse e-mail.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Renvoyer l’e-mail' }));

    expect(await screen.findByText('Lien renvoyé : regardez votre boîte e-mail.')).toBeVisible();
    const resend = calls.find((c) => c.key === 'POST /auth/email/resend');
    expect(JSON.parse(resend?.init.body as string)).toEqual({
      email: 'awa@example.com',
      password: 'Kx7#pQ2m',
    });
  });

  it('affiche l’erreur réelle si le renvoi de l’e-mail échoue (relecture DEC-175)', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/login': apiError(403, 'email_not_verified'),
      'POST /auth/email/resend': apiError(429, 'throttled'),
    });
    renderAt('/connexion');
    type('E-mail', 'awa@example.com');
    type('Mot de passe', 'Kx7#pQ2m');
    submit();

    fireEvent.click(await screen.findByRole('button', { name: 'Renvoyer l’e-mail' }));

    expect(await screen.findByText(/Patientez une minute/)).toBeVisible();
    expect(screen.queryByText('Lien renvoyé : regardez votre boîte e-mail.')).toBeNull();
  });

  it('un vendeur connecté mais non confirmé est renvoyé vers la connexion (DEC-175)', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'GET /auth/me': { status: 200, body: seller({ status: 'approved', email_verified: false }) },
      'POST /auth/logout': { status: 204 },
      ...sellerSpace(),
    });
    renderAt('/app');

    expect(await screen.findByText('Confirmez d’abord votre adresse e-mail.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Renvoyer l’e-mail' })).toBeVisible();
  });

  it('prévient après trop de tentatives', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/login': apiError(429, 'throttled'),
    });
    renderAt('/connexion');
    type('E-mail', 'awa@example.com');
    type('Mot de passe', 'x');
    submit();

    expect(await screen.findByText(/Patientez une minute/)).toBeVisible();
  });

  it('envoie l’e-mail et le mot de passe avec le jeton CSRF, puis ouvre l’espace', async () => {
    document.cookie = 'csrftoken=jeton-test';
    const me = seller({ status: 'approved' });
    const calls = mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/login': { status: 200, body: me },
      'GET /auth/me': { status: 200, body: me },
      ...sellerSpace(),
    });
    renderAt('/connexion');
    type('E-mail', ' awa@example.com ');
    type('Mot de passe', 'Kx7#pQ2m');
    submit();

    expect(await screen.findByRole('heading', { name: /Bonjour/ })).toBeVisible();
    const login = calls.find((c) => c.key === 'POST /auth/login');
    expect(new Headers(login?.init.headers).get('X-CSRFToken')).toBe('jeton-test');
    expect(JSON.parse(login?.init.body as string)).toEqual({
      email: 'awa@example.com',
      password: 'Kx7#pQ2m',
    });
  });

  it('ouvre l’admin pour un compte de l’équipe', async () => {
    const admin = { id: 'a', role: 'admin', username: 'fondateur', email: 'f@example.com' };
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/login': { status: 200, body: admin },
      'GET /auth/me': { status: 200, body: admin },
    });
    renderAt('/connexion');
    type('E-mail', 'f@example.com');
    type('Mot de passe', 'secret');
    submit();

    expect(await screen.findByRole('heading', { name: /Bonjour fondateur/ })).toBeVisible();
  });

  it('affiche la page publique à la racine, avec un lien vers la connexion', () => {
    mockApi({});
    renderAt('/');
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: 'Se connecter' })).toHaveAttribute(
      'href',
      '/connexion',
    );
  });

  it('garde la session sur le site public : « Mon espace » remplace la connexion', async () => {
    mockApi({ 'GET /auth/me': { status: 200, body: seller({ status: 'approved' }) } });
    renderAt('/');
    const header = screen.getByRole('banner');

    expect(await within(header).findByRole('link', { name: 'Mon espace' })).toHaveAttribute(
      'href',
      '/app',
    );
    expect(within(header).queryByRole('link', { name: 'Se connecter' })).toBeNull();
  });
});

describe('Mot de passe oublié', () => {
  it('envoie le lien sans dire si le compte existe', async () => {
    const calls = mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/password/forgot': { status: 204 },
    });
    renderAt('/mot-de-passe-oublie');
    type('E-mail', 'awa@example.com');
    fireEvent.click(screen.getByRole('button', { name: 'Recevoir le lien' }));

    expect(await screen.findByText('Vérifiez votre boîte e-mail')).toBeVisible();
    const call = calls.find((c) => c.key === 'POST /auth/password/forgot');
    expect(JSON.parse(call?.init.body as string)).toEqual({ email: 'awa@example.com' });
  });

  it('enregistre le nouveau mot de passe depuis le lien reçu', async () => {
    const calls = mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/password/reset': { status: 204 },
    });
    renderAt('/mot-de-passe/nouveau?uid=abc&jeton=xyz');
    type('Nouveau mot de passe', 'Nouveau-2026');
    type('Confirmer le mot de passe', 'Nouveau-2026');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Mot de passe changé')).toBeVisible();
    const call = calls.find((c) => c.key === 'POST /auth/password/reset');
    expect(JSON.parse(call?.init.body as string)).toEqual({
      uid: 'abc',
      token: 'xyz',
      password: 'Nouveau-2026',
      password_confirm: 'Nouveau-2026',
    });
  });

  it('explique un lien expiré', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/password/reset': apiError(400, 'invalid_token'),
    });
    renderAt('/mot-de-passe/nouveau?uid=abc&jeton=vieux');
    type('Nouveau mot de passe', 'Nouveau-2026');
    type('Confirmer le mot de passe', 'Nouveau-2026');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('link', { name: 'Demander un nouveau lien' })).toBeVisible();
  });
});

describe('Confirmation de l’e-mail', () => {
  it('confirme l’adresse dès l’ouverture du lien, une seule fois', async () => {
    const calls = mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/email/confirm': { status: 204 },
    });
    renderAt('/confirmer-email?jeton=abc');

    expect(await screen.findByText('Adresse confirmée')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute(
      'href',
      '/connexion',
    );
    const confirms = calls.filter((c) => c.key === 'POST /auth/email/confirm');
    expect(confirms).toHaveLength(1);
    expect(JSON.parse(confirms[0]?.init.body as string)).toEqual({ token: 'abc' });
  });

  it('explique un lien invalide', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/email/confirm': apiError(400, 'invalid_token'),
    });
    renderAt('/confirmer-email?jeton=faux');

    expect(await screen.findByText(/nouveau lien pourra être renvoyé/)).toBeVisible();
  });
});

describe('Onglet Compte', () => {
  it('se déconnecte', async () => {
    const calls = mockApi({
      'GET /auth/me': { status: 200, body: seller({ status: 'approved' }) },
      'POST /auth/logout': { status: 204 },
      ...sellerSpace(),
    });
    renderAt('/app/compte');
    expect(await screen.findByText('+221 77 000 00 01')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /auth/logout')).toBe(true);
  });

  it('enregistre le compte Wave ou Orange Money', async () => {
    const before = seller({ status: 'approved', payout_set: false });
    const after = seller({ status: 'approved', payout_set: true, payout_wallet: 'orange_money' });
    const calls = mockApi({
      'GET /auth/me': { status: 200, body: before },
      'PUT /seller/payout-account': { status: 200, body: after },
      ...sellerSpace(),
    });
    renderAt('/app/compte');
    expect(await screen.findByText('Compte de versement manquant')).toBeVisible();
    fireEvent.click(screen.getByLabelText('Orange Money'));
    type('Numéro du compte', '77 000 00 02');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le compte' }));

    expect(await screen.findByText('Versées sur votre compte Orange Money.')).toBeVisible();
    const put = calls.find((c) => c.key === 'PUT /seller/payout-account');
    expect(JSON.parse(put?.init.body as string)).toEqual({
      wallet: 'orange_money',
      phone: '+221770000002',
      account_name: 'Awa Diop',
    });
  });

  // DEC-175 : la connexion exige déjà une adresse confirmée, donc plus de bannière ni de
  // bouton « renvoyer » dans l'espace vendeur connecté (le renvoi se fait depuis la connexion).
});
