import { whatsappUrl } from '../../shared/lib/support';

/** Lien WhatsApp du support, avec un message d'accueil prérempli. */
export function supportLink(
  message = 'Bonjour, je voudrais en savoir plus sur Access Digital Groupe.',
) {
  return whatsappUrl(undefined, message);
}
