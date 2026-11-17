/**
 * Lien WhatsApp du support (DEC-89). Le numéro vient de VITE_SUPPORT_WHATSAPP : c'est une
 * information publique, pas un secret. Sans réglage, pas de lien.
 */
export function whatsappUrl(number = import.meta.env.VITE_SUPPORT_WHATSAPP): string | null {
  const digits = (number ?? '').replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : null;
}
