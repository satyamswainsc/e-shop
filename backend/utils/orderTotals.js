const TAX_RATE = 0.19;
const TAX_STAMP = 1;
const SHIPPING_FEE = 6;
const DEMO_COUPON = "ESHOP15";

function getOrderTotals(
  subtotal,
  deliveryMethod,
  couponCode = "",
  hasItems = subtotal > 0
) {
  const normalizedCoupon = couponCode.trim().toUpperCase();
  if (normalizedCoupon && normalizedCoupon !== DEMO_COUPON) {
    return { error: "This promo code is not valid." };
  }

  const discount =
    normalizedCoupon === DEMO_COUPON
      ? Math.round(subtotal * 0.15 * 100) / 100
      : 0;
  const taxableSubtotal = subtotal - discount;
  const tax = Math.round(taxableSubtotal * TAX_RATE * 100) / 100;
  const shipping =
    hasItems && deliveryMethod === "ship" ? SHIPPING_FEE : 0;
  const taxStamp = hasItems ? TAX_STAMP : 0;

  return {
    subtotal,
    shipping,
    tax,
    taxStamp,
    discount,
    couponCode: normalizedCoupon,
    total:
      Math.round((taxableSubtotal + shipping + tax + taxStamp) * 100) / 100,
  };
}

module.exports = getOrderTotals;
