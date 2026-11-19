import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppRoutes } from '../../app/routes';
import { whatsappUrl } from '../../shared/lib/support';
import { apiError, mockApi, seller, sellerSpace } from '../../test/api-mock';
import { nextPathFor } from './api';
import type { Me } from './api';
import { phoneDigits, phoneProblem, toInternational } from './phone';

function renderAt(path: string, state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: path, state }]}>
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
  it('suit l’ordre : téléphone, pièces, espace', () => {
    expect(nextPathFor(seller() as Me)).toBe('/verification-telephone');
    expect(nextPathFor(seller({ phone_verified: true }) as Me)).toBe('/verification-compte');
    expect(nextPathFor(seller({ phone_verified: true, documents_submitted: true }) as Me)).toBe(
      '/app',
    );
    expect(
      nextPathFor(
        seller({ phone_verified: true, documents_submitted: true, status: 'rejected' }) as Me,
      ),
    ).toBe('/verification-compte');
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
    type('Téléphone', '77 000 00 01');
    type('Mot de passe', 'Kx7#pQ2m');
    fireEvent.click(screen.getByLabelText(/J’accepte les/));
  }
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }));

  it('affiche l’aide du nom, le préfixe +221, le clavier numérique, sans code interne', () => {
    mockApi({});
    renderAt('/inscription');

    expect(screen.getByText('Tel qu’il figure sur votre pièce d’identité.')).toBeVisible();
    expect(screen.getByText('+221')).toBeVisible();
    expect(screen.getByLabelText('Téléphone')).toHaveAttribute('inputmode', 'numeric');
    expect(screen.getByRole('link', { name: 'conditions d’utilisation' })).toHaveAttribute(
      'href',
      '/conditions',
    );
    expectNoInternalCode();
  });

  it('garde le bouton actif et montre sous chaque champ ce qui manque', () => {
    const calls = mockApi({});
    renderAt('/inscription');
    const button = screen.getByRole('button', { name: 'Créer mon compte' });
    expect(button).toBeEnabled();
    submit();

    expect(screen.getByText('Indiquez votre nom complet.')).toBeVisible();
    expect(screen.getByText('Indiquez votre numéro de téléphone.')).toBeVisible();
    expect(screen.getByText('Choisissez un mot de passe.')).toBeVisible();
    expect(screen.getByText('Cochez cette case pour créer votre compte.')).toBeVisible();
    expect(screen.getByLabelText('Nom complet')).toHaveAttribute('aria-invalid', 'true');
    expect(calls).toHaveLength(0);

    type('Téléphone', '77 000');
    type('Mot de passe', 'court');
    submit();
    expect(screen.getByText(/9 chiffres/)).toBeVisible();
    expect(screen.getByText('8 caractères minimum.')).toBeVisible();
  });

  it('affiche et masque le mot de passe avec le bouton œil', () => {
    mockApi({});
    renderAt('/inscription');
    const input = screen.getByLabelText('Mot de passe');
    expect(input).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }));
    expect(input).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Masquer le mot de passe' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('crée le compte (numéro en +221, conditions acceptées) puis demande le code SMS', async () => {
    const calls = mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/signup': { status: 201, body: seller() },
      'GET /auth/me': { status: 200, body: seller() },
    });
    renderAt('/inscription');
    fill();
    fireEvent.click(screen.getByLabelText('Entreprise'));
    submit();

    expect(await screen.findByRole('heading', { name: 'Confirmez votre numéro' })).toBeVisible();
    const signup = calls.find((c) => c.key === 'POST /auth/signup');
    expect(JSON.parse(signup?.init.body as string)).toEqual({
      full_name: 'Awa Diop',
      phone: '+221770000001',
      legal_status: 'company',
      password: 'Kx7#pQ2m',
      accept_terms: true,
    });
    // Le code vient de partir : le renvoi est bloqué 60 s.
    expect(screen.getByRole('button', { name: 'Renvoyer un code dans 1:00' })).toBeDisabled();
  });

  it('signale un numéro déjà inscrit sous le champ téléphone', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/signup': apiError(409, 'phone_taken'),
    });
    renderAt('/inscription');
    fill();
    submit();

    expect(await screen.findByText(/Ce numéro est déjà inscrit/)).toBeVisible();
    expect(screen.getByLabelText('Téléphone')).toHaveAttribute('aria-invalid', 'true');
  });

  it('signale un mot de passe refusé par le serveur (trop courant)', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/signup': apiError(400, 'weak_password'),
    });
    renderAt('/inscription');
    fill();
    submit();

    expect(await screen.findByText(/trop courant/)).toBeVisible();
  });

  it('affiche un message clair si le réseau tombe', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );
    renderAt('/inscription');
    fill();
    submit();

    expect(await screen.findByText(/Vérifiez votre réseau/)).toBeVisible();
  });

  it('ouvre la page des conditions (texte à venir)', () => {
    mockApi({});
    renderAt('/conditions');
    expect(screen.getByRole('heading', { name: 'Conditions d’utilisation' })).toBeVisible();
    expectNoInternalCode();
  });
});

describe('SC-03 Code SMS', () => {
  const confirm = () => fireEvent.click(screen.getByRole('button', { name: 'Confirmer' }));

  it('guide la saisie sans désactiver le bouton', async () => {
    const calls = mockApi({ 'GET /auth/me': { status: 200, body: seller() } });
    renderAt('/verification-telephone');
    expect(
      await screen.findByText('Nous avons envoyé un code à 6 chiffres au +221 77 000 00 01.'),
    ).toBeVisible();
    expectNoInternalCode();

    confirm();
    expect(screen.getByText('Saisissez le code reçu par SMS.')).toBeVisible();
    type('Code reçu par SMS', '123');
    confirm();
    expect(screen.getByText('Le code a 6 chiffres.')).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /auth/phone/verify')).toBe(false);
  });

  it('indique le nombre d’essais restants après un mauvais code', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: seller() },
      'POST /auth/phone/verify': apiError(400, 'invalid_code', { attempts_left: 4 }),
    });
    renderAt('/verification-telephone');
    type('Code reçu par SMS', '12a34-56');
    expect(screen.getByLabelText('Code reçu par SMS')).toHaveValue('123456');
    confirm();

    expect(await screen.findByText('Code incorrect · 4 essais restants.')).toBeVisible();
  });

  it('explique un code expiré et un nombre d’essais dépassé', async () => {
    let code = 'code_expired';
    mockApi({
      'GET /auth/me': { status: 200, body: seller() },
      'POST /auth/phone/verify': () => apiError(400, code),
    });
    renderAt('/verification-telephone');
    type('Code reçu par SMS', '123456');
    confirm();
    expect(await screen.findByText(/Ce code a expiré/)).toBeVisible();

    code = 'too_many_attempts';
    confirm();
    expect(await screen.findByText(/Trop d’essais/)).toBeVisible();
  });

  it('confirme le bon code puis passe aux pièces justificatives', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: seller() },
      'POST /auth/phone/verify': { status: 200, body: seller({ phone_verified: true }) },
    });
    renderAt('/verification-telephone');
    type('Code reçu par SMS', '123456');
    confirm();

    expect(
      await screen.findByRole('heading', { name: 'Vérification de votre compte' }),
    ).toBeVisible();
  });

  it('renvoie un code quand l’attente est terminée', async () => {
    const calls = mockApi({
      'GET /auth/me': { status: 200, body: seller() },
      'POST /auth/phone/resend': { status: 204 },
    });
    renderAt('/verification-telephone');
    fireEvent.click(screen.getByRole('button', { name: 'Renvoyer un code' }));

    expect(await screen.findByText('Nouveau code envoyé.')).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /auth/phone/resend')).toBe(true);
    expect(screen.getByRole('button', { name: /Renvoyer un code dans/ })).toBeDisabled();
  });

  it('renvoie vers la connexion sans session', async () => {
    mockApi({ 'GET /auth/me': apiError(403, 'not_authenticated') });
    renderAt('/verification-telephone');

    expect(await screen.findByRole('heading', { name: /^Bon retour\s!$/ })).toBeVisible();
  });
});

describe('SC-04 Pièces justificatives', () => {
  const verified = seller({ phone_verified: true });
  const pick = (file: File) =>
    fireEvent.change(screen.getByLabelText(/Photo de votre carte/), { target: { files: [file] } });
  const send = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer pour validation' }));

  it('pré-remplit le numéro (lisible, sans +221) et le nom, et montre ce qui manque', async () => {
    const calls = mockApi({ 'GET /auth/me': { status: 200, body: verified } });
    renderAt('/verification-compte');
    expect(await screen.findByDisplayValue('77 000 00 01')).toBeVisible();
    expect(screen.getByDisplayValue('Awa Diop')).toBeVisible();
    expectNoInternalCode();

    type('Nom du titulaire', ' ');
    send();
    expect(screen.getByText('Ajoutez la photo de votre CNI.')).toBeVisible();
    expect(screen.getByText('Indiquez le nom du titulaire du compte.')).toBeVisible();
    // Le message disparaît dès que le champ est corrigé.
    type('Nom du titulaire', 'Awa Diop');
    expect(screen.queryByText('Indiquez le nom du titulaire du compte.')).toBeNull();
    expect(calls.some((c) => c.key.startsWith('PUT'))).toBe(false);
  });

  it('refuse un PDF ou une photo trop lourde avant tout envoi', async () => {
    const calls = mockApi({ 'GET /auth/me': { status: 200, body: verified } });
    renderAt('/verification-compte');
    await screen.findByDisplayValue('Awa Diop');

    pick(new File(['%PDF'], 'cni.pdf', { type: 'application/pdf' }));
    expect(screen.getByText(/Format refusé/)).toBeVisible();

    const heavy = new File(['x'], 'cni.jpg', { type: 'image/jpeg' });
    Object.defineProperty(heavy, 'size', { value: 11 * 1024 * 1024 });
    pick(heavy);
    expect(screen.getByText(/Photo trop lourde/)).toBeVisible();

    send();
    expect(calls.some((c) => c.key.startsWith('PUT'))).toBe(false);
  });

  it('envoie la CNI et le compte Orange Money, puis affiche l’attente de validation', async () => {
    const done = seller({ phone_verified: true, documents_submitted: true });
    let current = verified;
    const calls = mockApi({
      'GET /auth/me': () => ({ status: 200, body: current }),
      'PUT /seller/profile/verification': () => {
        current = done;
        return { status: 200, body: done };
      },
      ...sellerSpace(),
    });
    renderAt('/verification-compte');
    await screen.findByDisplayValue('77 000 00 01');
    pick(new File(['img'], 'cni.png', { type: 'image/png' }));
    fireEvent.click(screen.getByLabelText('Orange Money'));
    send();

    expect(await screen.findByText('Compte en cours de vérification')).toBeVisible();
    expectNoInternalCode();
    const sent = calls.find((c) => c.key === 'PUT /seller/profile/verification');
    const form = sent?.init.body as FormData;
    expect(form.get('payout_wallet')).toBe('orange_money');
    expect(form.get('payout_phone')).toBe('+221770000001');
    expect(form.get('payout_account_name')).toBe('Awa Diop');
    expect((form.get('id_document') as File).name).toBe('cni.png');
    // Le navigateur doit fixer lui-même le Content-Type (frontière multipart).
    expect(new Headers(sent?.init.headers).has('Content-Type')).toBe(false);
  });

  it('affiche le refus du serveur (image illisible)', async () => {
    mockApi({
      'GET /auth/me': { status: 200, body: verified },
      'PUT /seller/profile/verification': apiError(400, 'invalid_document'),
    });
    renderAt('/verification-compte');
    await screen.findByDisplayValue('Awa Diop');
    pick(new File(['pas une image'], 'cni.jpg', { type: 'image/jpeg' }));
    send();

    expect(await screen.findByText(/Photo de la CNI refusée/)).toBeVisible();
  });

  it('montre le motif d’un refus par l’admin', async () => {
    mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({
          phone_verified: true,
          documents_submitted: true,
          status: 'rejected',
          review_note: 'CNI floue',
        }),
      },
    });
    renderAt('/verification-compte');

    expect(await screen.findByText(/Motif : CNI floue/)).toBeVisible();
  });
});

describe('SC-05 Connexion', () => {
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

  it('montre ce qui manque, sans code interne', () => {
    const calls = mockApi({});
    renderAt('/connexion');
    expectNoInternalCode();
    submit();

    expect(screen.getByText('Indiquez votre numéro de téléphone.')).toBeVisible();
    expect(screen.getByText('Indiquez votre mot de passe.')).toBeVisible();
    expect(calls).toHaveLength(0);
  });

  it('propose WhatsApp pour un mot de passe oublié', () => {
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '221 77 123 45 67');
    mockApi({});
    renderAt('/connexion');

    expect(screen.getByRole('link', { name: 'Contactez-nous sur WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/221771234567',
    );
  });

  it('affiche le texte WhatsApp sans lien tant que le numéro n’est pas réglé', () => {
    // Indépendant de la machine : .env.local peut contenir un vrai numéro.
    vi.stubEnv('VITE_SUPPORT_WHATSAPP', '');
    mockApi({});
    renderAt('/connexion');

    expect(screen.getByText('Contactez-nous sur WhatsApp.')).toBeVisible();
    expect(screen.queryByRole('link', { name: /WhatsApp/ })).toBeNull();
    expect(whatsappUrl('')).toBeNull();
  });

  it('affiche un message neutre si les identifiants sont faux', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/login': apiError(400, 'invalid_credentials'),
    });
    renderAt('/connexion');
    type('Téléphone', '770000001');
    type('Mot de passe', 'faux');
    submit();

    expect(await screen.findByText('Identifiants incorrects.')).toBeVisible();
  });

  it('prévient après trop de tentatives', async () => {
    mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/login': apiError(429, 'throttled'),
    });
    renderAt('/connexion');
    type('Téléphone', '770000001');
    type('Mot de passe', 'x');
    submit();

    expect(await screen.findByText(/Patientez une minute/)).toBeVisible();
  });

  it('envoie le numéro en +221 avec le jeton CSRF et reprend le parcours', async () => {
    document.cookie = 'csrftoken=jeton-test';
    const calls = mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/login': { status: 200, body: seller({ phone_verified: true }) },
      'GET /auth/me': { status: 200, body: seller({ phone_verified: true }) },
    });
    renderAt('/connexion');
    type('Téléphone', '77 000 00 01');
    type('Mot de passe', 'Kx7#pQ2m');
    submit();

    expect(
      await screen.findByRole('heading', { name: 'Vérification de votre compte' }),
    ).toBeVisible();
    const login = calls.find((c) => c.key === 'POST /auth/login');
    expect(new Headers(login?.init.headers).get('X-CSRFToken')).toBe('jeton-test');
    expect(JSON.parse(login?.init.body as string)).toEqual({
      identifier: '+221770000001',
      password: 'Kx7#pQ2m',
    });
  });

  it('transmet tel quel un identifiant d’équipe (avec des lettres)', async () => {
    const calls = mockApi({
      'GET /auth/csrf': { status: 204 },
      'POST /auth/login': { status: 200, body: { id: 'a', role: 'admin', username: 'admin' } },
      'GET /auth/me': { status: 200, body: { id: 'a', role: 'admin', username: 'admin' } },
      'GET /admin/dashboard': {
        status: 200,
        body: {
          sellers_to_review: 0,
          orders_to_confirm: 0,
          orders_to_prepare: 0,
          orders_to_ship: 0,
          orders_shipping: 0,
          cash_to_confirm: 0,
          cash_overdue: 0,
          payments_pending: 0,
          refused_returns_pending: 0,
        },
      },
    });
    renderAt('/connexion');
    type('Téléphone', 'admin');
    type('Mot de passe', 'secret');
    submit();

    expect(await screen.findByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
    const login = calls.find((c) => c.key === 'POST /auth/login');
    expect(JSON.parse(login?.init.body as string)).toMatchObject({ identifier: 'admin' });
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
});

describe('Onglet Compte', () => {
  it('se déconnecte', async () => {
    const calls = mockApi({
      'GET /auth/me': {
        status: 200,
        body: seller({ phone_verified: true, documents_submitted: true, status: 'approved' }),
      },
      'POST /auth/logout': { status: 204 },
      ...sellerSpace(),
    });
    renderAt('/app/compte');
    expect(await screen.findByText('+221 77 000 00 01')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));

    expect(await screen.findByRole('heading', { name: /^Bon retour\s!$/ })).toBeVisible();
    expect(calls.some((c) => c.key === 'POST /auth/logout')).toBe(true);
  });
});
