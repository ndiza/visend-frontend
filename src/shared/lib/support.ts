/**
 * Lien WhatsApp du support (DEC-89). Le numéro vient de VITE_SUPPORT_WHATSAPP : c'est une
 * information publique, pas un secret. Sans réglage, pas de lien.
 */
export function whatsappUrl(
  number = import.meta.env.VITE_SUPPORT_WHATSAPP,
  message?: string,
): string | null {
  const digits = (number ?? '').replace(/\D/g, '');
  if (!digits) return null;
  return message
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${digits}`;
}
