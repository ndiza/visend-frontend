import { useContext } from 'react';

import { SellerContext } from '../seller/SellerContext';

/** Numéro WhatsApp du vendeur connecté, ajouté au message partagé (DEC-116). */
export function useSellerPhone(): string | undefined {
  return useContext(SellerContext)?.me.seller?.phone;
}
