import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Headphones,
  MapPin,
  PackageCheck,
  ShoppingCart,
  Truck,
  UserRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import AccountMenu from "../components/AccountMenu";
import "./CheckoutPage.css";

const API = "http://localhost:5000/api";
const GOVERNORATES = [
  "Ariana",
  "Béja",
  "Ben Arous",
  "Bizerte",
  "Gabès",
  "Gafsa",
  "Jendouba",
  "Kairouan",
  "Kasserine",
  "Kebili",
  "Kef",
  "Mahdia",
  "Manouba",
  "Medenine",
  "Monastir",
  "Nabeul",
  "Sfax",
  "Sidi Bouzid",
  "Siliana",
  "Sousse",
  "Tataouine",
  "Tozeur",
  "Tunis",
  "Zaghouan",
];

function authConfig(signal) {
  return {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
    },
    signal,
  };
}

function formatCurrency(value) {
  const amount = Number(value) || 0;
  return `${amount.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })} TND`;
}

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || error.message || fallback;
}

function makeCheckoutRequestId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random()
    .toString(16)
    .slice(2)}`;
}

function isValidAddress(address) {
  return Boolean(
    address.state.trim() &&
      address.street.trim() &&
      /^\d{4,6}$/.test(address.postalCode)
  );
}

function isValidInvoiceAddress(address) {
  return Boolean(
    address.firstName.trim() &&
      address.lastName.trim() &&
      isValidAddress(address)
  );
}

function CheckoutAddressFields({
  value,
  onChange,
  includeNames = false,
  idPrefix,
}) {
  function updateField(event) {
    const { name, value: fieldValue } = event.target;
    onChange((current) => ({ ...current, [name]: fieldValue }));
  }

  return (
    <div className="checkout-address-fields">
      {includeNames && (
        <>
          <label className="checkout-field">
            First name
            <input
              id={`${idPrefix}-first-name`}
              name="firstName"
              autoComplete="given-name"
              value={value.firstName}
              onChange={updateField}
              required
            />
          </label>
          <label className="checkout-field">
            Last name
            <input
              id={`${idPrefix}-last-name`}
              name="lastName"
              autoComplete="family-name"
              value={value.lastName}
              onChange={updateField}
              required
            />
          </label>
        </>
      )}
      <label className="checkout-field">
        State / governorate
        <select
          id={`${idPrefix}-state`}
          name="state"
          value={value.state}
          onChange={updateField}
          required
        >
          <option value="">Select a governorate</option>
          {GOVERNORATES.map((governorate) => (
            <option key={governorate} value={governorate}>
              {governorate}
            </option>
          ))}
        </select>
      </label>
      <label className="checkout-field checkout-field-wide">
        Street address
        <textarea
          id={`${idPrefix}-street`}
          name="street"
          rows="2"
          autoComplete="street-address"
          value={value.street}
          onChange={updateField}
          required
        />
      </label>
      <label className="checkout-field">
        Postal code
        <input
          id={`${idPrefix}-postal-code`}
          name="postalCode"
          inputMode="numeric"
          maxLength={6}
          value={value.postalCode}
          onChange={(event) => {
            const postalCode = event.target.value.replace(/\D/g, "").slice(0, 6);
            onChange((current) => ({ ...current, postalCode }));
          }}
          required
        />
      </label>
    </div>
  );
}

function CheckoutHeader({ navigate, itemCount }) {
  return (
    <header className="checkout-header">
      <div className="checkout-topline">
        <div className="checkout-header-inner">
          <span>Personal</span>
        </div>
      </div>
      <div className="checkout-header-inner checkout-mainline">
        <button
          type="button"
          className="checkout-logo"
          onClick={() => navigate("/dashboard")}
        >
          E-Shop
        </button>
        <div className="checkout-header-actions">
          <AccountMenu />
          <button
            type="button"
            className="checkout-header-cart"
            aria-label={`My cart${itemCount ? `, ${itemCount} items` : ""}`}
            onClick={() => navigate("/cart")}
          >
            <ShoppingCart size={18} />
            {itemCount > 0 && <span>{itemCount}</span>}
          </button>
        </div>
      </div>
    </header>
  );
}

function CheckoutStepper({ step }) {
  const steps = [
    { title: "Personal information", icon: UserRound },
    { title: "Delivery", icon: Truck },
    { title: "Payment", icon: CreditCard },
  ];

  return (
    <ol className="checkout-stepper" aria-label="Checkout progress">
      {steps.map(({ title, icon: Icon }, index) => {
        const isCurrent = step === index + 1;
        const isComplete = step > index + 1;
        return (
          <li
            key={title}
            className={`checkout-step${isCurrent ? " is-current" : ""}${
              isComplete ? " is-complete" : ""
            }`}
            aria-current={isCurrent ? "step" : undefined}
          >
            <span className="checkout-step-icon">
              {isComplete ? <CheckCircle2 size={18} /> : <Icon size={17} />}
            </span>
            <span>{title}</span>
          </li>
        );
      })}
    </ol>
  );
}

function OrderTotals({ quote, completed = false }) {
  if (!quote) return null;
  return (
    <div className="checkout-totals">
      <div>
        <span>Subtotal</span>
        <strong>{formatCurrency(quote.subtotal)}</strong>
      </div>
      <div>
        <span>Shipping</span>
        <strong>{quote.shipping > 0 ? formatCurrency(quote.shipping) : "Free"}</strong>
      </div>
      <div>
        <span>Tax</span>
        <strong>{formatCurrency(quote.tax)}</strong>
      </div>
      <div>
        <span>Tax stamp</span>
        <strong>{formatCurrency(quote.taxStamp)}</strong>
      </div>
      {quote.discount > 0 && (
        <div className="checkout-discount-row">
          <span>Discount ({quote.couponCode})</span>
          <strong>-{formatCurrency(quote.discount)}</strong>
        </div>
      )}
      <div className="checkout-total-row">
        <span>{completed ? "Paid total" : "Total"}</span>
        <strong>{formatCurrency(quote.total)}</strong>
      </div>
      <p>Including applicable taxes</p>
    </div>
  );
}

function OrderItems({ items }) {
  return (
    <div className="checkout-order-items">
      {items.map((item) => (
        <article className="checkout-order-item" key={item.id || item.productId}>
          <img src={item.image} alt="" />
          <div>
            <span>{item.brand}</span>
            <strong>{item.title}</strong>
            <small>Quantity: {item.quantity}</small>
          </div>
          <b>{formatCurrency(item.price * item.quantity)}</b>
        </article>
      ))}
    </div>
  );
}

function CheckoutSummary({ quote, loading, error }) {
  return (
    <aside className="checkout-help-column">
      <section className="checkout-help-card">
        <span className="checkout-help-icon">
          <Headphones size={20} />
        </span>
        <h2>Need help?</h2>
        <p>Our customer care team is here to help you with your order.</p>
        <a href="mailto:support@eshop.tn">Contact support</a>
        <span className="checkout-help-hours">Available every day</span>
      </section>
      <section className="checkout-mini-summary">
        <h2>Order summary</h2>
        {loading ? (
          <p role="status">Calculating your order…</p>
        ) : error ? (
          <p className="checkout-summary-error" role="alert">{error}</p>
        ) : quote ? (
          <>
            <span>{quote.items.length} product{quote.items.length === 1 ? "" : "s"}</span>
            <OrderTotals quote={quote} />
          </>
        ) : (
          <p>Your order summary will appear here.</p>
        )}
      </section>
    </aside>
  );
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [cart, setCart] = useState(null);
  const [cartLoading, setCartLoading] = useState(true);
  const [cartError, setCartError] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState("ship");
  const [personalInfo, setPersonalInfo] = useState({
    salutation: "Mr",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
  });
  const [shippingAddress, setShippingAddress] = useState({
    state: "",
    street: "",
    postalCode: "",
  });
  const [invoiceAddress, setInvoiceAddress] = useState({
    firstName: "",
    lastName: "",
    state: "",
    street: "",
    postalCode: "",
  });
  const [invoiceSameAsShipping, setInvoiceSameAsShipping] = useState(true);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [quoteError, setQuoteError] = useState("");
  const [couponNotice, setCouponNotice] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardError, setCardError] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const [checkoutRequestId] = useState(makeCheckoutRequestId);

  useEffect(() => {
    const controller = new AbortController();
    axios
      .get(`${API}/cart`, authConfig(controller.signal))
      .then(({ data }) => {
        if (!data || !Array.isArray(data.items)) {
          throw new Error("The cart service returned an invalid response.");
        }
        setCart(data);
        setCartError("");
      })
      .catch((error) => {
        if (!axios.isCancel(error)) {
          setCart(null);
          setCartError(getErrorMessage(error, "Your cart could not be loaded."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCartLoading(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!cart || cart.items.length === 0) return undefined;
    const controller = new AbortController();

    axios
      .post(
        `${API}/checkout/quote`,
        { deliveryMethod, couponCode: appliedCoupon },
        authConfig(controller.signal)
      )
      .then(({ data }) => {
        if (
          !data ||
          !Array.isArray(data.items) ||
          !["subtotal", "shipping", "tax", "taxStamp", "discount", "total"].every(
            (key) => Number.isFinite(Number(data[key]))
          )
        ) {
          throw new Error("The checkout service returned invalid totals.");
        }
        setQuote(data);
        setQuoteError("");
        setCouponNotice(
          data.couponCode
            ? `Promo code ${data.couponCode} applied.`
            : appliedCoupon
              ? "Promo code removed."
              : ""
        );
      })
      .catch((error) => {
        if (!axios.isCancel(error)) {
          setQuote(null);
          setQuoteError(getErrorMessage(error, "Order totals could not be calculated."));
          setCouponNotice("");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setQuoteLoading(false);
      });

    return () => controller.abort();
  }, [appliedCoupon, cart, deliveryMethod]);

  const itemCount = useMemo(
    () => (cart?.items || []).reduce((total, item) => total + item.quantity, 0),
    [cart]
  );

  const personalInfoValid = useMemo(
    () =>
      personalInfo.firstName.trim().length > 0 &&
      personalInfo.lastName.trim().length > 0 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personalInfo.email.trim()) &&
      /^\d{8}$/.test(personalInfo.phone),
    [personalInfo]
  );

  const invoiceNeedsOwnAddress =
    deliveryMethod === "pickup" || !invoiceSameAsShipping;
  const deliveryInfoValid =
    (deliveryMethod === "pickup" || isValidAddress(shippingAddress)) &&
    (!invoiceNeedsOwnAddress || isValidInvoiceAddress(invoiceAddress));

  function updatePersonalInfo(event) {
    const { name, value } = event.target;
    if (name === "phone") {
      setPersonalInfo((current) => ({
        ...current,
        phone: value.replace(/\D/g, "").slice(0, 8),
      }));
      return;
    }
    setPersonalInfo((current) => ({ ...current, [name]: value }));
  }

  function applyCoupon() {
    const nextCoupon = couponInput.trim().toUpperCase();
    if (nextCoupon === appliedCoupon) return;
    setQuoteLoading(true);
    setQuoteError("");
    setCouponNotice("");
    setAppliedCoupon(nextCoupon);
  }

  function changeDeliveryMethod(method) {
    if (method === deliveryMethod) return;
    setQuoteLoading(true);
    setQuoteError("");
    setDeliveryMethod(method);
  }

  function getInvoiceAddress() {
    if (deliveryMethod === "ship" && invoiceSameAsShipping) {
      return {
        firstName: personalInfo.firstName.trim(),
        lastName: personalInfo.lastName.trim(),
        ...shippingAddress,
      };
    }
    return invoiceAddress;
  }

  async function submitPayment(event) {
    event.preventDefault();
    setCardError("");
    setCheckoutError("");

    if (!/^\d{14}$/.test(cardNumber)) {
      setCardError("Enter a valid 14-digit card number.");
      return;
    }
    if (!quote || quoteLoading || quoteError) {
      setCheckoutError(quoteError || "Order totals are not ready yet. Please wait.");
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await axios.post(
        `${API}/checkout`,
        {
          checkoutRequestId,
          personalInfo: {
            ...personalInfo,
            firstName: personalInfo.firstName.trim(),
            lastName: personalInfo.lastName.trim(),
            email: personalInfo.email.trim(),
          },
          deliveryMethod,
          shippingAddress:
            deliveryMethod === "ship" ? shippingAddress : null,
          invoiceAddress: getInvoiceAddress(),
          couponCode: appliedCoupon,
          cardNumber,
        },
        authConfig()
      );
      if (!data?.order?.orderNumber || !Array.isArray(data.order.items)) {
        throw new Error("The checkout service returned an invalid order.");
      }
      setOrder(data.order);
      setCardNumber("");
    } catch (error) {
      const message = getErrorMessage(error, "Your order could not be completed.");
      if (error.response?.status === 402 || /card/i.test(message)) {
        setCardError(message);
      } else {
        setCheckoutError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function renderPersonalStep() {
    return (
      <>
        <div className="checkout-card-heading">
          <span>01</span>
          <div>
            <h1>Personal information</h1>
            <p>Enter your contact details for this order.</p>
          </div>
        </div>
        <fieldset className="checkout-salutation">
          <legend>Title</legend>
          {["Mr", "Mrs"].map((title) => (
            <label key={title}>
              <input
                type="radio"
                name="salutation"
                value={title}
                checked={personalInfo.salutation === title}
                onChange={updatePersonalInfo}
              />
              <span>{title}</span>
            </label>
          ))}
        </fieldset>
        <div className="checkout-form-grid">
          <label className="checkout-field">
            First name <i>*</i>
            <input
              name="firstName"
              autoComplete="given-name"
              value={personalInfo.firstName}
              onChange={updatePersonalInfo}
              placeholder="First name"
              required
            />
          </label>
          <label className="checkout-field">
            Last name <i>*</i>
            <input
              name="lastName"
              autoComplete="family-name"
              value={personalInfo.lastName}
              onChange={updatePersonalInfo}
              placeholder="Last name"
              required
            />
          </label>
          <label className="checkout-field checkout-field-wide">
            Email address <i>*</i>
            <input
              type="email"
              name="email"
              autoComplete="email"
              value={personalInfo.email}
              onChange={updatePersonalInfo}
              placeholder="name@example.com"
              required
            />
          </label>
          <label className="checkout-field checkout-phone-field checkout-field-wide">
            Phone number <i>*</i>
            <span className="checkout-phone-input">
              <span aria-label="Tunisia country code">🇹🇳 +216</span>
              <input
                type="tel"
                name="phone"
                autoComplete="tel-national"
                inputMode="numeric"
                maxLength={8}
                value={personalInfo.phone}
                onChange={updatePersonalInfo}
                placeholder="XX XXX XXX"
                required
              />
            </span>
            {personalInfo.phone.length > 0 && personalInfo.phone.length < 8 && (
              <small className="checkout-field-hint">Enter all 8 digits.</small>
            )}
          </label>
        </div>
        <div className="checkout-form-actions">
          <button
            type="button"
            className="checkout-primary-button"
            disabled={!personalInfoValid}
            onClick={() => setStep(2)}
          >
            Continue to delivery <ChevronRight size={16} />
          </button>
        </div>
      </>
    );
  }

  function renderDeliveryStep() {
    return (
      <>
        <div className="checkout-card-heading">
          <span>02</span>
          <div>
            <h1>Delivery</h1>
            <p>Choose how you would like to receive your order.</p>
          </div>
        </div>
        <fieldset className="checkout-delivery-options">
          <legend>Delivery method</legend>
          <label className={deliveryMethod === "ship" ? "selected" : ""}>
            <input
              type="radio"
              name="deliveryMethod"
              value="ship"
              checked={deliveryMethod === "ship"}
              onChange={() => changeDeliveryMethod("ship")}
            />
            <Truck size={19} />
            <span><strong>Ship to address</strong><small>Delivered to your door</small></span>
            <b>6.00 TND</b>
          </label>
          <label className={deliveryMethod === "pickup" ? "selected" : ""}>
            <input
              type="radio"
              name="deliveryMethod"
              value="pickup"
              checked={deliveryMethod === "pickup"}
              onChange={() => changeDeliveryMethod("pickup")}
            />
            <MapPin size={19} />
            <span><strong>Pick up</strong><small>Collect from an E-Shop location</small></span>
            <b>Free</b>
          </label>
        </fieldset>

        {deliveryMethod === "ship" && (
          <section className="checkout-address-section">
            <h2>Shipping address</h2>
            <CheckoutAddressFields
              idPrefix="shipping"
              value={shippingAddress}
              onChange={setShippingAddress}
            />
          </section>
        )}

        <section className="checkout-address-section checkout-invoice-section">
          <h2>{deliveryMethod === "pickup" ? "Invoice address" : "Invoice address"}</h2>
          {deliveryMethod === "ship" ? (
            <div className="checkout-address-choice">
              <label>
                <input
                  type="radio"
                  name="invoiceAddress"
                  checked={invoiceSameAsShipping}
                  onChange={() => setInvoiceSameAsShipping(true)}
                />
                Same as shipping address
              </label>
              <label>
                <input
                  type="radio"
                  name="invoiceAddress"
                  checked={!invoiceSameAsShipping}
                  onChange={() => setInvoiceSameAsShipping(false)}
                />
                Use a different invoice address
              </label>
            </div>
          ) : (
            <p className="checkout-muted">
              Add an address for your invoice. Your order will be ready for pickup.
            </p>
          )}
          {invoiceNeedsOwnAddress && (
            <CheckoutAddressFields
              idPrefix="invoice"
              value={invoiceAddress}
              onChange={setInvoiceAddress}
              includeNames
            />
          )}
        </section>
        <div className="checkout-form-actions checkout-split-actions">
          <button type="button" className="checkout-back-button" onClick={() => setStep(1)}>
            <ArrowLeft size={15} /> Back
          </button>
          <button
            type="button"
            className="checkout-primary-button"
            disabled={!deliveryInfoValid}
            onClick={() => setStep(3)}
          >
            Continue to payment <ChevronRight size={16} />
          </button>
        </div>
      </>
    );
  }

  function renderPaymentStep() {
    const invoice = getInvoiceAddress();
    return (
      <>
        <div className="checkout-card-heading">
          <span>03</span>
          <div>
            <h1>Payment and review</h1>
            <p>Review your order and confirm payment securely.</p>
          </div>
        </div>
        <div className="checkout-review-list">
          <section className="checkout-review-section">
            <div className="checkout-review-heading">
              <h2>Personal information</h2>
              <button type="button" onClick={() => setStep(1)}>Edit</button>
            </div>
            <p>{personalInfo.salutation} {personalInfo.firstName} {personalInfo.lastName}</p>
            <p>{personalInfo.email} · +216 {personalInfo.phone}</p>
          </section>
          <section className="checkout-review-section">
            <div className="checkout-review-heading">
              <h2>{deliveryMethod === "ship" ? "Delivery address" : "Pick up"}</h2>
              <button type="button" onClick={() => setStep(2)}>Edit</button>
            </div>
            {deliveryMethod === "ship" ? (
              <p>{shippingAddress.street}, {shippingAddress.state} {shippingAddress.postalCode}</p>
            ) : (
              <p>Pick up at an E-Shop location · Free</p>
            )}
            <p>
              Invoice: {invoice.street}, {invoice.state} {invoice.postalCode}
            </p>
          </section>
        </div>

        <section className="checkout-payment-section">
          <h2>Payment method</h2>
          <div className="checkout-payment-method">
            <span className="checkout-payment-radio" />
            <CreditCard size={19} />
            <div>
              <strong>Credit card</strong>
              <small>Card payments are verified securely by E-Shop.</small>
            </div>
            <span className="checkout-card-brands">VISA · Mastercard</span>
          </div>
          <form onSubmit={submitPayment} noValidate>
            <label className="checkout-field checkout-card-number-field">
              Card number <i>*</i>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="cc-number"
                maxLength={14}
                value={cardNumber}
                onChange={(event) => {
                  setCardNumber(event.target.value.replace(/\D/g, "").slice(0, 14));
                  setCardError("");
                }}
                placeholder="Enter your 14-digit card number"
                aria-invalid={Boolean(cardError)}
                aria-describedby={cardError ? "checkout-card-error" : "checkout-card-hint"}
              />
            </label>
            {cardError ? (
              <p className="checkout-inline-error" id="checkout-card-error" role="alert">
                {cardError}
              </p>
            ) : (
              <p className="checkout-field-hint" id="checkout-card-hint">
                Enter the 14-digit demo card configured for your account.
              </p>
            )}
            {checkoutError && (
              <p className="checkout-inline-error" role="alert">{checkoutError}</p>
            )}
            <div className="checkout-review-items">
              <div className="checkout-section-title">
                <h2>Your items</h2>
                <span>{quote?.items?.length || 0} product{quote?.items?.length === 1 ? "" : "s"}</span>
              </div>
              {quote?.items?.length ? (
                <OrderItems items={quote.items} />
              ) : (
                <p className="checkout-muted">Your items are being loaded.</p>
              )}
            </div>
            <div className="checkout-coupon-form">
              <label className="checkout-field" htmlFor="checkout-coupon">Promo code</label>
              <div>
                <input
                  id="checkout-coupon"
                  value={couponInput}
                  onChange={(event) => setCouponInput(event.target.value)}
                  placeholder="Enter promo code"
                />
                <button type="button" disabled={quoteLoading} onClick={applyCoupon}>Apply</button>
              </div>
              {couponNotice && <small className="checkout-coupon-success">{couponNotice}</small>}
            </div>
            {quoteError && <p className="checkout-inline-error" role="alert">{quoteError}</p>}
            {quote && <OrderTotals quote={quote} />}
            <div className="checkout-form-actions checkout-split-actions">
              <button type="button" className="checkout-back-button" onClick={() => setStep(2)}>
                <ArrowLeft size={15} /> Back
              </button>
              <button
                type="submit"
                className="checkout-primary-button checkout-pay-button"
                disabled={submitting || quoteLoading || !quote}
              >
                {submitting ? "Verifying payment…" : `Pay ${quote ? formatCurrency(quote.total) : ""}`}
              </button>
            </div>
          </form>
        </section>
      </>
    );
  }

  function renderSuccess() {
    if (!order) return null;
    return (
      <section className="checkout-success">
        <span className="checkout-success-icon"><PackageCheck size={30} /></span>
        <p className="checkout-success-eyebrow">Payment approved</p>
        <h1>Your order has been placed!</h1>
        <p className="checkout-success-message">
          Thank you, {order.customer.firstName}. We have received your order.
        </p>
        <div className="checkout-success-number">
          <span>Order number</span>
          <strong>{order.orderNumber}</strong>
        </div>
        <div className="checkout-success-details">
          <div>
            <h2>Delivery</h2>
            <p>
              {order.deliveryMethod === "pickup"
                ? "Pick up at an E-Shop location"
                : `${order.shippingAddress.street}, ${order.shippingAddress.state} ${order.shippingAddress.postalCode}`}
            </p>
          </div>
          <div>
            <h2>Payment</h2>
            <p>Credit card ending in {order.payment.cardLastFour}</p>
          </div>
        </div>
        <OrderItems items={order.items} />
        <OrderTotals quote={order} completed />
        <div className="checkout-success-actions">
          <button type="button" className="checkout-primary-button" onClick={() => navigate("/dashboard")}>
            Continue shopping
          </button>
          <button type="button" className="checkout-back-button" onClick={() => navigate("/orders")}>
            View my orders
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="checkout-page">
      <CheckoutHeader navigate={navigate} itemCount={itemCount} />
      <main className="checkout-layout">
        <nav className="checkout-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={() => navigate("/dashboard")}>Homepage</button>
          <ChevronRight size={13} />
          <button type="button" onClick={() => navigate("/cart")}>My Cart</button>
          <ChevronRight size={13} />
          <span>Checkout</span>
        </nav>

        {cartLoading ? (
          <div className="checkout-state" role="status">Loading your checkout…</div>
        ) : cartError ? (
          <section className="checkout-error-state" role="alert">
            <h1>Checkout is unavailable</h1>
            <p>{cartError}</p>
            <button type="button" className="checkout-primary-button" onClick={() => navigate("/cart")}>
              Return to cart
            </button>
          </section>
        ) : !cart?.items.length ? (
          <section className="checkout-error-state">
            <span><ShoppingCart size={23} /></span>
            <h1>Your cart is empty</h1>
            <p>Add an item to your cart before continuing to checkout.</p>
            <button type="button" className="checkout-primary-button" onClick={() => navigate("/products")}>
              Browse products
            </button>
          </section>
        ) : (
          <>
            <div className="checkout-page-title">
              <div>
                <h1>{order ? "Order complete" : "Checkout"}</h1>
                <p>Complete your order in a few simple steps.</p>
              </div>
              {!order && <span>{itemCount} item{itemCount === 1 ? "" : "s"}</span>}
            </div>
            {!order && <CheckoutStepper step={step} />}
            <div className={`checkout-content-grid${order ? " checkout-content-success" : ""}`}>
              <section className="checkout-form-card">
                {order
                  ? renderSuccess()
                  : step === 1
                    ? renderPersonalStep()
                    : step === 2
                      ? renderDeliveryStep()
                      : renderPaymentStep()}
              </section>
              {!order && (
                <CheckoutSummary
                  quote={quote}
                  loading={quoteLoading}
                  error={quoteError}
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
