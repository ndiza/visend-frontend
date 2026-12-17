import type { ReactNode } from 'react';
import { Link } from 'react-router';

/**
 * Textes juridiques repris fidèlement de `docs/legal/` (CGU, politique de confidentialité,
 * mentions légales), validés par le fondateur. Aucune règle n'est inventée ici : ce fichier ne
 * fait que mettre en forme le texte source pour l'écran. La mention interne sur l'absence de
 * relecture d'avocat (présente dans les documents sources) n'est pas affichée au public.
 */

const CONTACT_EMAIL = 'contact@accessdigitalgroupe.com';
const CONTACT_PHONE = '+221 77 182 59 97';
const CONTACT_PHONE_HREF = 'tel:+221771825997';

/** Lien cliquable vers l'e-mail de contact (mailto), réutilisé dans les trois documents. */
const emailLink = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

/** Lien cliquable vers le téléphone de contact (tel). */
const phoneLink = <a href={CONTACT_PHONE_HREF}>{CONTACT_PHONE}</a>;

export type LegalSection = { id: string; heading: string; body: ReactNode };
export type LegalDoc = {
  title: string;
  lead: ReactNode;
  updatedAt: string;
  sections: LegalSection[];
};

/** « Conditions générales d'utilisation et de vente », page /conditions. */
export const TERMS: LegalDoc = {
  title: 'Conditions générales d’utilisation et de vente',
  updatedAt: '2026-12-17',
  lead: (
    <>
      Access Digital Groupe (« la plateforme », « nous ») édite le site accessdigitalgroupe.com et
      l’application qui l’accompagne. La plateforme met en relation des e-commerçants (« vendeurs »,
      « vous ») avec un catalogue de produits qu’elle possède, stocke, livre et encaisse.
    </>
  ),
  sections: [
    {
      id: 'qui-propose-ce-service',
      heading: '1. Qui propose ce service',
      body: (
        <>
          <p>
            Identité complète de la société : voir les{' '}
            <Link to="/mentions-legales">mentions légales</Link>.
          </p>
          <p>
            En créant un compte, vous acceptez ces conditions. La date de votre acceptation est
            enregistrée.
          </p>
        </>
      ),
    },
    {
      id: 'objet',
      heading: '2. Objet',
      body: (
        <>
          <p>Ces conditions régissent :</p>
          <ul>
            <li>l’inscription et l’utilisation du compte vendeur ;</li>
            <li>l’abonnement mensuel à la plateforme ;</li>
            <li>
              la vente, par le vendeur à ses propres clients, des produits du catalogue d’Access
              Digital Groupe ;
            </li>
            <li>la livraison, l’encaissement et le versement de la commission.</li>
          </ul>
          <p>
            Access Digital Groupe ne vend rien directement au grand public sur ce site : les
            produits sont vendus par les vendeurs abonnés, sur leurs propres canaux (réseaux
            sociaux, boutique en ligne, bouche-à-oreille).
          </p>
        </>
      ),
    },
    {
      id: 'qui-peut-sinscrire',
      heading: '3. Qui peut s’inscrire',
      body: (
        <>
          <p>
            Toute personne peut créer un compte vendeur : nom, e-mail, numéro de téléphone, mot de
            passe. Aucune pièce d’identité n’est demandée à l’inscription. Le compte est actif
            immédiatement, mais vous devez d’abord confirmer votre adresse e-mail en cliquant sur le
            lien reçu par e-mail avant de pouvoir vous connecter.
          </p>
          <p>
            Une inscription sur le site crée toujours un compte vendeur. Aucun compte n’a de droits
            d’administration par défaut.
          </p>
          <p>
            Aucun numéro NINEA n’est demandé aux vendeurs pour l’instant. Cette règle pourra évoluer
            avec l’activité ; vous en serez informé à l’avance.
          </p>
        </>
      ),
    },
    {
      id: 'abonnement',
      heading: '4. L’abonnement',
      body: (
        <>
          <h3>4.1 Niveaux et prix</h3>
          <p>
            Il existe 4 niveaux d’abonnement mensuel : 9 900, 14 900, 19 900 et 24 900 F CFA. Le
            niveau détermine la commission maximale des produits que vous pouvez voir et vendre :
            plus votre niveau est élevé, plus vous avez accès à des produits à forte commission.
          </p>
          <p>
            Tant que vous n’avez payé aucun abonnement, vous ne voyez aucun produit et vous ne
            pouvez pas commander.
          </p>
          <h3>4.2 Paiement de l’abonnement</h3>
          <p>
            Vous payez votre abonnement en ligne, par carte, Wave ou Orange Money via notre
            prestataire de paiement (MoneyFusion), ou en envoyant votre paiement à notre équipe qui
            active votre abonnement manuellement.
          </p>
          <p>
            Les frais prélevés par le prestataire de paiement en ligne sont à votre charge, en plus
            du prix de l’abonnement : vous payez le prix affiché plus ces frais, et la plateforme
            reçoit le prix plein.
          </p>
          <p>
            Vous ne pouvez avoir qu’<strong>un seul paiement d’abonnement en attente</strong> à la
            fois. Si un paiement est déjà en cours de traitement, vous devez attendre son issue
            avant d’en lancer un nouveau.
          </p>
          <h3>4.3 Changer de niveau</h3>
          <ul>
            <li>
              <strong>Monter de niveau</strong> prend effet tout de suite, jusqu’à la même date
              d’échéance que votre abonnement actuel. Vous payez seulement la différence de prix
              pour le temps restant jusqu’à cette échéance. Au renouvellement suivant, vous payez le
              prix plein du nouveau niveau.
            </li>
            <li>
              <strong>Descendre de niveau</strong> prend effet à la fin de la période déjà payée :
              vous gardez votre niveau actuel jusqu’à cette date, puis vous passez au niveau
              inférieur choisi.
            </li>
            <li>Il n’y a aucun remboursement en cas de changement ou d’arrêt.</li>
          </ul>
          <h3>4.4 Fin de l’abonnement</h3>
          <p>
            Un rappel vous est envoyé (dans l’application et par e-mail) 5 jours avant l’échéance,
            et le jour même. Si vous ne payez pas, votre compte reste accessible pendant 5 jours
            après l’échéance. Passé ce délai, sans paiement, votre accès est coupé : vous ne voyez
            plus le catalogue et vous ne pouvez plus passer de commande, jusqu’à ce que vous
            renouveliez, au niveau de votre choix.
          </p>
          <p>
            Les commandes déjà passées avant la coupure vont à leur terme, et leurs commissions vous
            sont versées normalement.
          </p>
          <p>
            Arrêter d’utiliser la plateforme signifie simplement ne pas renouveler : votre accès
            reste actif jusqu’à la fin de la période déjà payée.
          </p>
        </>
      ),
    },
    {
      id: 'produits-et-prix',
      heading: '5. Les produits et leur prix',
      body: (
        <>
          <p>
            Chaque produit du catalogue est enregistré par Access Digital Groupe avec son prix de
            vente au client final et la commission que vous touchez par vente livrée et payée. Vous
            voyez ces deux montants pour chaque produit visible à votre niveau.
          </p>
          <p>
            Vous ne pouvez pas modifier le prix de vente fixé par Access Digital Groupe. Vous vendez
            au prix affiché.
          </p>
        </>
      ),
    },
    {
      id: 'passer-une-commande',
      heading: '6. Passer une commande',
      body: (
        <>
          <p>
            Pour chaque commande, vous devez avoir appelé votre client et obtenu sa confirmation
            avant de la saisir sur la plateforme ; vous le confirmez en cochant une case prévue à
            cet effet. Une commande peut contenir plusieurs produits.
          </p>
          <p>
            Les informations obligatoires sur le client final sont : nom, téléphone, ville, quartier
            ou adresse, et un point de repère. Vous pouvez aussi indiquer un deuxième téléphone, un
            commentaire et un créneau de livraison souhaité.
          </p>
          <p>
            Avant de valider, vous voyez le montant exact à annoncer à votre client : prix des
            produits, plus les frais de livraison si votre client est hors de Dakar ou dans une zone
            payante de Dakar.
          </p>
          <p>
            Si un produit est en rupture avant l’expédition, nous vous prévenons et vous choisissez
            : livrer le reste de la commande, ou l’annuler. Vous pouvez annuler vous-même une
            commande tant qu’elle n’a pas encore été préparée ; ensuite, seule notre équipe peut
            l’annuler.
          </p>
        </>
      ),
    },
    {
      id: 'livraison-et-paiement',
      heading: '7. Livraison et paiement à la livraison',
      body: (
        <>
          <p>
            Le client final paie en francs CFA, au moment de la livraison, uniquement ce qu’il garde
            :
          </p>
          <ul>
            <li>
              à Dakar, il paie en espèces au livreur (le prix des produits, plus des frais de
              livraison selon sa zone) ;
            </li>
            <li>
              hors de Dakar, il paie à la réception, par Wave ou Orange Money, directement sur le
              compte d’Access Digital Groupe (prix des produits plus un forfait de transport).
            </li>
          </ul>
          <p>
            Le client final n’est jamais obligé de payer à l’avance et n’a pas besoin de créer de
            compte sur la plateforme : ses informations sont saisies par vous, pour la livraison.
          </p>
          <p>
            En cas de refus partiel (le client garde certains produits et en refuse d’autres), il ne
            paie que ce qu’il garde, et vous ne touchez une commission que sur les produits gardés.
            Les frais de livraison, eux, restent dus en entier par le client.
          </p>
        </>
      ),
    },
    {
      id: 'refus-et-retours',
      heading: '8. Refus de livraison et retours',
      body: (
        <>
          <p>
            Quand un client refuse un colis, le coût du transport aller-retour est{' '}
            <strong>toujours à la charge d’Access Digital Groupe</strong>, à Dakar comme en dehors,
            sans aucune retenue sur vos commissions. Si une nouvelle tentative de livraison réussit
            ensuite, vous touchez votre commission normalement.
          </p>
          <p>
            Access Digital Groupe gère seule les colis refusés, les clients injoignables et les
            litiges liés à la livraison.
          </p>
          <p>
            Nous suivons le taux de refus de chaque vendeur. Un taux de refus élevé peut amener
            notre équipe à vous avertir ou, si nécessaire, à suspendre votre compte.
          </p>
          <h3>Retour d’un produit déjà payé</h3>
          <p>
            Si un client rend un produit après l’avoir payé à la livraison, notre équipe
            l’enregistre dès que le produit revient à notre dépôt. La commission correspondante est
            alors :
          </p>
          <ul>
            <li>annulée, si elle ne vous a pas encore été versée ;</li>
            <li>ou retenue sur vos prochaines commissions, si elle vous a déjà été versée.</li>
          </ul>
          <p>
            Le remboursement du client, dans ce cas, se fait en dehors de la plateforme, au prix
            payé.
          </p>
        </>
      ),
    },
    {
      id: 'commissions-et-versement',
      heading: '9. Commissions et versement',
      body: (
        <>
          <p>
            Vous touchez la commission du produit pour chaque exemplaire vendu, livré et payé (et
            gardé par le client, en cas de refus partiel).
          </p>
          <p>
            Votre commission vous est versée dans les <strong>24 heures</strong>, 7 jours sur 7, à
            partir du moment où :
          </p>
          <ul>
            <li>à Dakar, notre équipe confirme avoir reçu les espèces du livreur ;</li>
            <li>
              hors de Dakar, le paiement du client arrive sur le compte d’Access Digital Groupe.
            </li>
          </ul>
          <p>
            Un seul versement par jour vous est fait, regroupant toutes les commissions dues à ce
            moment-là. Aucun montant minimum n’est exigé pour être payé.
          </p>
        </>
      ),
    },
    {
      id: 'compte-de-versement',
      heading: '10. Compte de versement (Wave ou Orange Money)',
      body: (
        <>
          <p>
            Vous devez renseigner un numéro Wave ou Orange Money à votre nom pour recevoir vos
            commissions. Aucun versement n’est possible tant que ce compte n’est pas renseigné.
          </p>
          <p>
            Pour changer de compte de versement, vous devez saisir votre mot de passe et un code
            reçu par e-mail. Un e-mail d’alerte est envoyé aussitôt à votre adresse, au cas où ce
            changement ne viendrait pas de vous. Par sécurité, les versements vers un{' '}
            <strong>nouveau</strong> compte sont bloqués pendant <strong>72 heures</strong> après le
            changement (cette règle ne s’applique pas à votre tout premier compte enregistré).
          </p>
          <p>
            Le code de confirmation est valable 15 minutes et accepte au maximum 5 essais. Des
            limites supplémentaires s’appliquent pour empêcher les abus (nombre de codes envoyés et
            d’essais par jour).
          </p>
        </>
      ),
    },
    {
      id: 'messagerie-et-support',
      heading: '11. Messagerie et support',
      body: (
        <>
          <p>
            Tant que votre abonnement est actif, vous pouvez écrire à notre équipe depuis la
            plateforme (texte, photos, vidéos, commande jointe), dans la limite de 5 fichiers par
            message et de 30 fichiers ou 150 Mo par jour.
          </p>
          <p>
            Si vous n’avez pas d’abonnement actif (jamais abonné, accès coupé, ou compte suspendu),
            vous ne pouvez pas écrire depuis la plateforme : contactez-nous par WhatsApp. Vous
            gardez toujours la lecture de vos anciens messages.
          </p>
        </>
      ),
    },
    {
      id: 'suspension-et-contestation',
      heading: '12. Suspension et contestation',
      body: (
        <>
          <p>Nous pouvons suspendre votre compte. Un compte suspendu :</p>
          <ul>
            <li>ne voit plus le catalogue et ne peut plus passer de commande ;</li>
            <li>ne peut plus utiliser la messagerie ni changer son compte de versement ;</li>
            <li>garde l’accès en lecture seule à son historique ;</li>
            <li>peut encore ouvrir un litige sur une commande passée avant la suspension.</li>
          </ul>
          <p>Vos commissions en attente sont gelées jusqu’à notre décision sur votre compte.</p>
          <p>
            Vous pouvez contester une suspension depuis votre compte. Nous répondons dans un délai
            de 5 jours. Si la suspension est maintenue, vous pouvez la contester à nouveau.
          </p>
        </>
      ),
    },
    {
      id: 'litiges',
      heading: '13. Litiges sur une commande',
      body: (
        <p>
          Vous pouvez ouvrir un litige sur une de vos commandes, en indiquant le motif. Notre équipe
          vous répond et clôt le litige (résolu ou refusé). L’ouverture ou la clôture d’un litige
          n’a aucun effet automatique sur l’argent ou le stock : les ajustements éventuels sont
          faits à part.
        </p>
      ),
    },
    {
      id: 'vos-responsabilites',
      heading: '14. Vos responsabilités',
      body: (
        <>
          <ul>
            <li>
              Vous êtes responsable des informations que vous saisissez sur vos clients (exactitude
              du nom, du téléphone et de l’adresse).
            </li>
            <li>
              Vous êtes responsable du contenu que vous publiez sur vos propres canaux de vente pour
              promouvoir les produits.
            </li>
            <li>
              Vous ne devez pas tenter de contourner les règles de visibilité des produits (par
              exemple, obtenir un produit réservé à un niveau supérieur au vôtre).
            </li>
            <li>Vous devez garder votre mot de passe confidentiel.</li>
          </ul>
          <p>
            <strong>Qui vend au client final ?</strong> C’est vous, le vendeur, qui vendez à votre
            client. Access Digital Groupe stocke, livre et encaisse le paiement{' '}
            <strong>pour votre compte</strong>, puis vous reverse votre commission.
          </p>
        </>
      ),
    },
    {
      id: 'nos-responsabilites',
      heading: '15. Nos responsabilités',
      body: (
        <>
          <p>Access Digital Groupe s’engage à :</p>
          <ul>
            <li>
              fournir le catalogue, le stockage, la livraison et l’encaissement décrits dans ces
              conditions ;
            </li>
            <li>vous verser la commission due dans les délais annoncés ;</li>
            <li>assumer seule le coût d’un refus de livraison, quelle qu’en soit la raison.</li>
          </ul>
          <p>
            Access Digital Groupe ne garantit pas un volume de ventes. La disponibilité du service
            peut être interrompue ponctuellement pour maintenance.
          </p>
        </>
      ),
    },
    {
      id: 'donnees-personnelles',
      heading: '16. Données personnelles',
      body: (
        <p>
          Le traitement de vos données, et de celles de vos clients finaux que vous nous
          transmettez, est décrit dans notre{' '}
          <Link to="/confidentialite">politique de confidentialité</Link>.
        </p>
      ),
    },
    {
      id: 'duree-et-resiliation',
      heading: '17. Durée et résiliation',
      body: (
        <p>
          Ces conditions s’appliquent tant que vous avez un compte sur la plateforme. Vous pouvez
          arrêter à tout moment en ne renouvelant pas votre abonnement (voir section 4.4). Nous
          pouvons résilier ou suspendre un compte en cas de non-respect de ces conditions.
        </p>
      ),
    },
    {
      id: 'droit-applicable',
      heading: '18. Droit applicable et litiges',
      body: (
        <p>
          Ces conditions sont soumises au droit sénégalais, notamment au Code des obligations
          civiles et commerciales. En cas de désaccord, nous vous invitons à nous contacter d’abord
          pour trouver une solution amiable. À défaut d’accord, les tribunaux compétents sont ceux
          du Sénégal.
        </p>
      ),
    },
    {
      id: 'modification',
      heading: '19. Modification de ces conditions',
      body: (
        <p>
          Nous pouvons modifier ces conditions pour refléter une évolution du service. La date de
          dernière mise à jour, en haut de ce document, change à chaque modification. Si un
          changement est important, nous vous en informons dans l’application.
        </p>
      ),
    },
  ],
};

/** Politique de confidentialité, page /confidentialite. */
export const PRIVACY: LegalDoc = {
  title: 'Politique de confidentialité',
  updatedAt: '2026-12-17',
  lead: (
    <>
      Comment Access Digital Groupe utilise et protège vos données personnelles, sur
      accessdigitalgroupe.com et son application, conformément à la loi sénégalaise n° 2008-12 du 25
      janvier 2008 sur la protection des données à caractère personnel.
    </>
  ),
  sections: [
    {
      id: 'responsable-du-traitement',
      heading: '1. Responsable du traitement',
      body: (
        <>
          <p>
            <strong>GIE Digital Marketing Consulting</strong>, groupement d’intérêt économique
            (GIE), NINEA 012818607, RCCM SN DKR 2026 C 5130, dont le siège est Zone de captage,
            arrêt 83, Dakar (Sénégal), exploitant le site accessdigitalgroupe.com sous le nom
            commercial Access Digital Groupe.
          </p>
          <p>Contact pour toute question sur vos données personnelles : {emailLink}.</p>
        </>
      ),
    },
    {
      id: 'donnees-collectees',
      heading: '2. Données que nous collectons',
      body: (
        <>
          <h3>2.1 Si vous êtes vendeur (e-commerçant abonné)</h3>
          <dl>
            <div>
              <dt>Nom</dt>
              <dd>Identifier votre compte</dd>
            </div>
            <div>
              <dt>Adresse e-mail</dt>
              <dd>Connexion, confirmation de compte, factures, rappels d’abonnement</dd>
            </div>
            <div>
              <dt>Numéro de téléphone</dt>
              <dd>Lien WhatsApp ajouté à vos partages de produits, contact</dd>
            </div>
            <div>
              <dt>Mot de passe</dt>
              <dd>Connexion (stocké de façon chiffrée, jamais en clair)</dd>
            </div>
            <div>
              <dt>Numéro Wave ou Orange Money</dt>
              <dd>Vous verser vos commissions</dd>
            </div>
            <div>
              <dt>Historique : abonnements, commandes, commissions, versements, messages</dt>
              <dd>Fonctionnement du service, comptabilité, preuve en cas de litige</dd>
            </div>
          </dl>
          <p>
            Nous ne demandons pas de pièce d’identité à l’inscription. Aucun numéro NINEA n’est
            demandé aux vendeurs pour l’instant.
          </p>
          <h3>2.2 Clients finaux (vos propres clients)</h3>
          <p>
            Vos clients ne créent pas de compte sur notre plateforme. Vous saisissez vous-même, pour
            chaque commande, les informations nécessaires à la livraison :
          </p>
          <dl>
            <div>
              <dt>Nom</dt>
              <dd>Livraison</dd>
            </div>
            <div>
              <dt>Téléphone (et un deuxième, facultatif)</dt>
              <dd>Livraison, confirmation, paiement à la réception hors de Dakar</dd>
            </div>
            <div>
              <dt>Ville, quartier ou adresse, point de repère</dt>
              <dd>Livraison, calcul des frais de transport</dd>
            </div>
            <div>
              <dt>Commentaire, créneau souhaité (facultatifs)</dt>
              <dd>Faciliter la livraison</dd>
            </div>
            <div>
              <dt>Référence et montant du paiement reçu hors de Dakar</dt>
              <dd>Rapprochement du paiement</dd>
            </div>
          </dl>
          <p>
            En saisissant ces informations, vous (le vendeur) confirmez les tenir légitimement de
            votre client, pour les besoins de la livraison de sa commande.
          </p>
          <h3>2.3 Employés d’Access Digital Groupe</h3>
          <p>
            Nom, adresse e-mail et journal de leurs actions sur la plateforme (traçabilité des
            opérations qui touchent l’argent ou le stock).
          </p>
          <h3>2.4 Données techniques</h3>
          <ul>
            <li>
              Un identifiant de session et un jeton de sécurité (CSRF), nécessaires pour rester
              connecté en toute sécurité. Ils sont supprimés à la déconnexion ou à l’expiration de
              la session.
            </li>
            <li>
              Un repère local, sur votre appareil, pour retenir quelles notifications vous avez déjà
              vues (ne contient aucune donnée personnelle).
            </li>
            <li>
              Des journaux techniques de fonctionnement du serveur, qui ne doivent contenir aucune
              donnée personnelle.
            </li>
          </ul>
          <p>
            <strong>Pas de cookie ou d’outil de mesure publicitaire.</strong> À la date de cette
            politique, le site n’utilise ni Google Analytics, ni pixel Facebook ou TikTok, ni aucun
            autre outil de suivi publicitaire ou statistique tiers. Si cela change, cette politique
            sera mise à jour avant toute mise en service.
          </p>
        </>
      ),
    },
    {
      id: 'finalites',
      heading: '3. Pourquoi nous utilisons ces données (finalités)',
      body: (
        <>
          <ul>
            <li>Gérer les comptes vendeurs et leurs abonnements.</li>
            <li>Exécuter les commandes : préparation, livraison, encaissement.</li>
            <li>Calculer et verser les commissions.</li>
            <li>Assurer le support et la messagerie entre vendeurs et équipe.</li>
            <li>Tenir la comptabilité et la traçabilité financière.</li>
            <li>Sécuriser la plateforme (prévention de la fraude et des abus).</li>
          </ul>
          <p>
            Nous n’utilisons pas vos données à des fins publicitaires et nous ne les revendons
            jamais.
          </p>
        </>
      ),
    },
    {
      id: 'destinataires',
      heading: '4. Destinataires de vos données',
      body: (
        <dl>
          <div>
            <dt>Équipe Access Digital Groupe (administrateurs et employés)</dt>
            <dd>Selon leur rôle, pour exploiter le service</dd>
          </div>
          <div>
            <dt>Vous (vendeur)</dt>
            <dd>
              Vos propres données et celles de vos propres clients, jamais celles d’un autre vendeur
            </dd>
          </div>
          <div>
            <dt>Livreurs et transporteurs</dt>
            <dd>
              Nom, téléphone, adresse et point de repère du client final, contenu du colis, pour la
              livraison
            </dd>
          </div>
          <div>
            <dt>MoneyFusion (paiement des abonnements)</dt>
            <dd>Numéro de paiement utilisé, montant, référence de commande</dd>
          </div>
          <div>
            <dt>Brevo (envoi des e-mails)</dt>
            <dd>Adresse e-mail, contenu du message envoyé</dd>
          </div>
          <div>
            <dt>Hébergeur (Contabo)</dt>
            <dd>L’ensemble des données stockées sur nos serveurs</dd>
          </div>
        </dl>
      ),
    },
    {
      id: 'transferts-hors-senegal',
      heading: '5. Transferts hors du Sénégal',
      body: (
        <>
          <p>
            Certaines de vos données sont traitées par des prestataires situés hors du Sénégal :
          </p>
          <ul>
            <li>
              <strong>Contabo</strong> (hébergement de la plateforme et de la base de données) :
              Allemagne, Union européenne ;
            </li>
            <li>
              <strong>Brevo</strong> (envoi des e-mails) : France ;
            </li>
            <li>
              <strong>MoneyFusion</strong> (paiement des abonnements) : Côte d’Ivoire (siège à
              Abidjan) ; MoneyFusion est édité par la société SC DIGIT@L ;
            </li>
            <li>
              <strong>OVHcloud</strong> (nom de domaine et messagerie e-mail de l’équipe) : France.
            </li>
          </ul>
          <p>
            La loi n° 2008-12 encadre les transferts de données personnelles hors du Sénégal. Nous
            accomplissons auprès de la Commission de protection des données personnelles (CDP) les
            formalités prévues pour ces transferts, et nous choisissons des prestataires qui
            s’engagent à protéger vos données.
          </p>
        </>
      ),
    },
    {
      id: 'duree-de-conservation',
      heading: '6. Durée de conservation',
      body: (
        <>
          <p>Nous conservons vos données pendant les durées suivantes :</p>
          <ul>
            <li>
              <strong>compte vendeur</strong> : tant que le compte est actif, puis{' '}
              <strong>3 ans</strong> après sa fermeture ;
            </li>
            <li>
              <strong>commandes, paiements, commissions et versements</strong> :{' '}
              <strong>10 ans</strong>, durée habituelle de conservation des pièces comptables ;
            </li>
            <li>
              <strong>journal des actions</strong> (sécurité et traçabilité) : <strong>1 an</strong>{' '}
              ;
            </li>
            <li>
              <strong>sauvegardes</strong> : <strong>14 jours</strong>, puis elles sont remplacées
              par les plus récentes.
            </li>
          </ul>
          <p>À la fin de ces durées, les données sont supprimées ou rendues anonymes.</p>
        </>
      ),
    },
    {
      id: 'securite',
      heading: '7. Sécurité',
      body: (
        <>
          <p>Nous protégeons vos données par :</p>
          <ul>
            <li>une connexion chiffrée (HTTPS) sur tout le site ;</li>
            <li>des mots de passe stockés de façon chiffrée, jamais en clair ;</li>
            <li>
              une isolation stricte entre vendeurs : vous n’avez jamais accès aux données d’un autre
              vendeur ;
            </li>
            <li>des sauvegardes régulières, chiffrées ;</li>
            <li>
              un journal qui garde la trace des actions importantes de notre équipe, pour prévenir
              les abus internes.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: 'vos-droits',
      heading: '8. Vos droits',
      body: (
        <>
          <p>
            Conformément à la loi n° 2008-12 du 25 janvier 2008, vous disposez des droits suivants
            sur vos données personnelles :
          </p>
          <ul>
            <li>
              <strong>droit d’accès</strong> : savoir quelles données nous détenons sur vous ;
            </li>
            <li>
              <strong>droit de rectification</strong> : corriger une donnée inexacte ;
            </li>
            <li>
              <strong>droit d’opposition</strong> : vous opposer, pour un motif légitime, à un
              traitement ;
            </li>
            <li>
              <strong>droit de suppression</strong> : demander l’effacement de vos données, dans les
              limites de nos obligations légales et comptables.
            </li>
          </ul>
          <p>
            Pour exercer ces droits, écrivez-nous à {emailLink}. Nous vous répondons dans un délai
            de <strong>30 jours</strong>.
          </p>
          <p>
            Si vous êtes un client final d’un vendeur et que vous souhaitez exercer ces droits sur
            les informations saisies pour votre livraison, vous pouvez vous adresser directement au
            vendeur chez qui vous avez commandé, ou à nous-mêmes à l’adresse ci-dessus.
          </p>
          <p>
            Vous pouvez aussi saisir la Commission de protection des données personnelles (CDP) du
            Sénégal (cdp.sn) si vous estimez que vos droits ne sont pas respectés.
          </p>
        </>
      ),
    },
    {
      id: 'mineurs',
      heading: '9. Mineurs',
      body: (
        <p>
          Ce service s’adresse à des personnes majeures souhaitant exercer une activité de vente.
          Nous ne collectons pas sciemment de données de mineurs à travers les comptes vendeurs.
        </p>
      ),
    },
    {
      id: 'contact',
      heading: '10. Contact',
      body: <p>Pour toute question sur cette politique : {emailLink}.</p>,
    },
    {
      id: 'modification',
      heading: '11. Modification de cette politique',
      body: (
        <p>
          Cette politique peut évoluer, notamment lors du dépôt de notre dossier auprès de la CDP.
          La date de dernière mise à jour, en haut de ce document, change à chaque modification.
        </p>
      ),
    },
  ],
};

/** Mentions légales, page /mentions-legales. */
export const MENTIONS: LegalDoc = {
  title: 'Mentions légales',
  updatedAt: '2026-12-17',
  lead: (
    <>
      Conformément à la loi sénégalaise n° 2008-08 du 25 janvier 2008 sur les transactions
      électroniques, qui impose à tout prestataire en ligne de s’identifier clairement, voici les
      informations relatives à l’éditeur du site accessdigitalgroupe.com.
    </>
  ),
  sections: [
    {
      id: 'editeur-du-site',
      heading: 'Éditeur du site',
      body: (
        <dl>
          <div>
            <dt>Nom commercial</dt>
            <dd>Access Digital Groupe</dd>
          </div>
          <div>
            <dt>Raison sociale</dt>
            <dd>
              GIE Digital Marketing Consulting (le service est exploité sous le nom « Access Digital
              Groupe »)
            </dd>
          </div>
          <div>
            <dt>Forme juridique</dt>
            <dd>Groupement d’intérêt économique (GIE)</dd>
          </div>
          <div>
            <dt>Capital social</dt>
            <dd>Sans capital</dd>
          </div>
          <div>
            <dt>NINEA</dt>
            <dd>012818607</dd>
          </div>
          <div>
            <dt>RCCM</dt>
            <dd>SN DKR 2026 C 5130</dd>
          </div>
          <div>
            <dt>Siège social</dt>
            <dd>Zone de captage, arrêt 83, Dakar (Sénégal)</dd>
          </div>
          <div>
            <dt>Numéro de téléphone</dt>
            <dd>{phoneLink}</dd>
          </div>
          <div>
            <dt>Adresse e-mail de contact</dt>
            <dd>{emailLink}</dd>
          </div>
        </dl>
      ),
    },
    {
      id: 'directeur-de-la-publication',
      heading: 'Directeur de la publication',
      body: <p>El Hadji Moussa Faye, président du GIE</p>,
    },
    {
      id: 'hebergement',
      heading: 'Hébergement',
      body: (
        <>
          <p>Le site et l’application sont hébergés par :</p>
          <p>
            <strong>Contabo GmbH</strong>
            <br />
            Aschauer Str. 32, 81549 Munich, Allemagne
            <br />
            Site : <a href="https://contabo.com">contabo.com</a>
          </p>
          <p>Le nom de domaine accessdigitalgroupe.com est enregistré auprès de :</p>
          <p>
            <strong>OVH SAS</strong>
            <br />
            2 rue Kellermann, 59100 Roubaix, France
            <br />
            Site : <a href="https://ovhcloud.com">ovhcloud.com</a>
          </p>
        </>
      ),
    },
    {
      id: 'prestataires-associes',
      heading: 'Prestataires associés au service',
      body: (
        <dl>
          <div>
            <dt>Paiement en ligne des abonnements</dt>
            <dd>MoneyFusion</dd>
          </div>
          <div>
            <dt>Envoi des e-mails</dt>
            <dd>Brevo (Sendinblue SAS, France)</dd>
          </div>
        </dl>
      ),
    },
    {
      id: 'propriete-intellectuelle',
      heading: 'Propriété intellectuelle',
      body: (
        <p>
          Les textes, visuels, logo et éléments graphiques du site accessdigitalgroupe.com sont la
          propriété d’Access Digital Groupe, sauf mention contraire. Toute reproduction sans
          autorisation est interdite.
        </p>
      ),
    },
    {
      id: 'contact',
      heading: 'Contact',
      body: <p>Pour toute question sur ces mentions légales : {emailLink}.</p>,
    },
  ],
};
