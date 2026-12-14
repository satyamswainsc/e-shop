export const CART_UPDATED_EVENT = "eshop:cart-updated";

export function notifyCartUpdated(cart) {
  const detail = Array.isArray(cart?.items) ? cart : undefined;
  window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail }));
}
