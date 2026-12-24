import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  ChevronDown,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Headphones,
  MapPin,
  ShoppingCart,
  Truck,
  UserRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import CartHeaderButton from "../components/CartHeaderButton";
import { notifyCartUpdated } from "../utils/cartEvents";
import "./CheckoutPage.css";

const API = "http://localhost:5000/api";
const NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u;
const INVALID_NAME_CHARACTERS = /[^\p{L}\p{M}'\u2019 -]/gu;
const EMAIL_PATTERN =
  /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?\.)+[A-Z]{2,}$/i;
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

function getNameError(value, label) {
  const name = value.trim();
  if (!name) return `${label} is required.`;
  if (name.length > 80) return `${label} must be 80 characters or fewer.`;
  return NAME_PATTERN.test(name)
    ? ""
    : "Use letters only; spaces, hyphens, and apostrophes are allowed.";
}

function getEmailError(value) {
  const email = value.trim();
  if (!email) return "Email address is required.";
  if (email.length > 254) return "Email address must be 254 characters or fewer.";
  return EMAIL_PATTERN.test(email) ? "" : "Enter a valid email address.";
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
            <span>First name</span>
            <input
              id={`${idPrefix}-first-name`}
              name="firstName"
              autoComplete="given-name"
              maxLength={80}
              value={value.firstName}
              onChange={updateField}
              required
            />
          </label>
          <label className="checkout-field">
            <span>Last name</span>
            <input
              id={`${idPrefix}-last-name`}
              name="lastName"
              autoComplete="family-name"
              maxLength={80}
              value={value.lastName}
              onChange={updateField}
              required
            />
          </label>
        </>
      )}
      <label className="checkout-field">
        <span>State / governorate</span>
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
        <span>Street address</span>
        <textarea
          id={`${idPrefix}-street`}
          name="street"
          rows="2"
          maxLength={200}
          autoComplete="street-address"
          value={value.street}
          onChange={updateField}
          required
        />
      </label>
      <label className="checkout-field">
        <span>Postal code</span>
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

function CheckoutHeader({ navigate }) {
  return (
    <header className="checkout-header">
      <div className="checkout-topline">
        <div className="checkout-header-inner checkout-topline-inner">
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
          <CartHeaderButton className="checkout-header-cart" />
        </div>
      </div>
    </header>
  );
}

function CheckoutStepper({ step, onStepChange }) {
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
            <button
              type="button"
              className="checkout-step-control"
              disabled={index + 1 >= step}
              aria-label={`Go to ${title}`}
              onClick={() => onStepChange(index + 1)}
            >
              <span className="checkout-step-icon">
                {isComplete ? <CheckCircle2 size={18} /> : <Icon size={17} />}
              </span>
              <span>{title}</span>
            </button>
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
        <span>{completed && quote.discount > 0 ? "After discount" : "Total"}</span>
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

function CheckoutHelpCard() {
  return (
    <section className="checkout-help-card">
      <span className="checkout-help-icon">
        <Headphones size={20} />
      </span>
      <h2>Need help?</h2>
      <p>
        Our support team is available 24/7 to assist you with your recharge or
        account queries
      </p>
      <a href="mailto:support@eshop.tn">Contact support</a>
    </section>
  );
}

function CheckoutSummary() {
  return (
    <aside className="checkout-help-column">
      <CheckoutHelpCard />
    </aside>
  );
}

function PurchasedOrderItems({ items }) {
  return (
    <div className="checkout-purchased-items">
      {items.map((item) => {
        const specifications =
          item.specifications && typeof item.specifications === "object"
            ? item.specifications
            : {};
        const color = specifications.Color || specifications.Colour;
        const capacity =
          specifications.Capacity ||
          specifications.Memory ||
          specifications.Storage;

        return (
          <article className="checkout-purchased-item" key={item.productId}>
            <div className="checkout-purchased-image">
              <img src={item.image} alt={item.title} />
            </div>
            <div className="checkout-purchased-info">
              <strong>{item.title}</strong>
              <b>{formatCurrency(item.price * item.quantity)}</b>
              {(color || capacity) && (
                <small>
                  {color && <>Color: {color}</>}
                  {color && capacity && " · "}
                  {capacity && <>Capacity: {capacity}</>}
                </small>
              )}
            </div>
            <span className="checkout-purchased-quantity">{item.quantity}</span>
          </article>
        );
      })}
    </div>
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
  const [personalInfoTouched, setPersonalInfoTouched] = useState({
    firstName: false,
    lastName: false,
    email: false,
  });
  const [nameInputWarnings, setNameInputWarnings] = useState({
    firstName: "",
    lastName: "",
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
  const lastValidCoupon = useRef("");
  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(true);
  const [quoteError, setQuoteError] = useState("");
  const [couponNotice, setCouponNotice] = useState("");
  const [couponError, setCouponError] = useState("");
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
        lastValidCoupon.current = data.couponCode || "";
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
          const message = getErrorMessage(
            error,
            "Order totals could not be calculated."
          );
          if (
            appliedCoupon &&
            error.response?.status === 400 &&
            /promo code is not valid/i.test(message)
          ) {
            setCouponError(message);
            lastValidCoupon.current = "";
            setAppliedCoupon("");
          } else {
            setQuoteError(message);
          }
          setCouponNotice("");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setQuoteLoading(false);
      });

    return () => controller.abort();
  }, [appliedCoupon, cart, deliveryMethod]);

  const personalInfoValid = useMemo(
    () =>
      NAME_PATTERN.test(personalInfo.firstName.trim()) &&
      personalInfo.firstName.trim().length <= 80 &&
      NAME_PATTERN.test(personalInfo.lastName.trim()) &&
      personalInfo.lastName.trim().length <= 80 &&
      personalInfo.email.trim().length <= 254 &&
      EMAIL_PATTERN.test(personalInfo.email.trim()) &&
      /^\d{8}$/.test(personalInfo.phone),
    [personalInfo]
  );
  const firstNameError =
    nameInputWarnings.firstName ||
    (personalInfoTouched.firstName
      ? getNameError(personalInfo.firstName, "First name")
      : "");
  const lastNameError =
    nameInputWarnings.lastName ||
    (personalInfoTouched.lastName
      ? getNameError(personalInfo.lastName, "Last name")
      : "");
  const emailError = personalInfoTouched.email
    ? getEmailError(personalInfo.email)
    : "";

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
    if (name === "firstName" || name === "lastName") {
      const allowedCharactersValue = value.replace(INVALID_NAME_CHARACTERS, "");
      const sanitizedValue = allowedCharactersValue.slice(0, 80);
      setNameInputWarnings((current) => ({
        ...current,
        [name]:
          allowedCharactersValue !== value
            ? "Use letters only; numbers and special characters are not allowed."
            : value.length > 80
              ? "Names must be 80 characters or fewer."
              : "",
      }));
      setPersonalInfo((current) => ({ ...current, [name]: sanitizedValue }));
      return;
    }
    setPersonalInfo((current) => ({
      ...current,
      [name]: name === "email" ? value.slice(0, 254) : value,
    }));
  }

  function markPersonalInfoTouched(name) {
    setPersonalInfoTouched((current) => ({ ...current, [name]: true }));
  }

  function applyCoupon() {
    const nextCoupon = couponInput.trim().toUpperCase();
    if (nextCoupon === appliedCoupon) return;
    setQuoteLoading(true);
    setQuoteError("");
    setCouponError("");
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
      notifyCartUpdated();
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
            <span>First name <i>*</i></span>
            <input
              name="firstName"
              autoComplete="given-name"
              maxLength={80}
              value={personalInfo.firstName}
              onChange={updatePersonalInfo}
              onBlur={() => markPersonalInfoTouched("firstName")}
              aria-invalid={Boolean(firstNameError)}
              aria-describedby={firstNameError ? "checkout-first-name-error" : undefined}
              placeholder="First name"
              required
            />
            {firstNameError && (
              <small className="checkout-inline-error" id="checkout-first-name-error" role="alert">
                {firstNameError}
              </small>
            )}
          </label>
          <label className="checkout-field">
            <span>Last name <i>*</i></span>
            <input
              name="lastName"
              autoComplete="family-name"
              maxLength={80}
              value={personalInfo.lastName}
              onChange={updatePersonalInfo}
              onBlur={() => markPersonalInfoTouched("lastName")}
              aria-invalid={Boolean(lastNameError)}
              aria-describedby={lastNameError ? "checkout-last-name-error" : undefined}
              placeholder="Last name"
              required
            />
            {lastNameError && (
              <small className="checkout-inline-error" id="checkout-last-name-error" role="alert">
                {lastNameError}
              </small>
            )}
          </label>
          <label className="checkout-field checkout-field-wide">
            <span>Email address <i>*</i></span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              value={personalInfo.email}
              onChange={updatePersonalInfo}
              onBlur={() => markPersonalInfoTouched("email")}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "checkout-email-error" : undefined}
              placeholder="name@example.com"
              required
            />
            {emailError && (
              <small className="checkout-inline-error" id="checkout-email-error" role="alert">
                {emailError}
              </small>
            )}
          </label>
          <label className="checkout-field checkout-phone-field checkout-field-wide">
            <span>Phone number <i>*</i></span>
            <span className="checkout-phone-input">
              <span aria-label="Tunisia country code">+216</span>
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
            Next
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
            <h1>Delivery method</h1>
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
        <div className="checkout-form-actions">
          <button
            type="button"
            className="checkout-primary-button"
            disabled={!deliveryInfoValid}
            onClick={() => setStep(3)}
          >
            Next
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
            <h1>Payment</h1>
            <p>Review your order and confirm payment securely.</p>
          </div>
        </div>
        <div className="checkout-review-list">
          <details className="checkout-review-section checkout-review-details">
            <summary className="checkout-review-summary">
              <h2>Personal information</h2>
              <ChevronDown size={15} aria-hidden="true" />
            </summary>
            <div className="checkout-review-content">
              <p>{personalInfo.salutation} {personalInfo.firstName} {personalInfo.lastName}</p>
              <p>{personalInfo.email} · +216 {personalInfo.phone}</p>
              <button type="button" onClick={() => setStep(1)}>Edit</button>
            </div>
          </details>
          <details className="checkout-review-section checkout-review-details" open>
            <summary className="checkout-review-summary">
              <h2>{deliveryMethod === "ship" ? "Delivery address" : "Pick up"}</h2>
              <span className="checkout-review-status">
                {deliveryMethod === "ship" ? "Ship" : "Free"}
              </span>
              <ChevronDown size={15} aria-hidden="true" />
            </summary>
            <div className="checkout-review-content">
              {deliveryMethod === "ship" ? (
                <div className="checkout-review-address">
                  <div>
                    <p>
                      {personalInfo.firstName} {personalInfo.lastName},{" "}
                      {shippingAddress.street}
                    </p>
                    <p>{shippingAddress.state}, Tunisia, {shippingAddress.postalCode}</p>
                  </div>
                  <button type="button" onClick={() => setStep(2)}>Edit</button>
                </div>
              ) : (
                <div className="checkout-review-address">
                  <p>Pick up at an E-Shop location · Free</p>
                  <button type="button" onClick={() => setStep(2)}>Edit</button>
                </div>
              )}
              {deliveryMethod === "ship" && invoiceSameAsShipping && (
                <button
                  type="button"
                  className="checkout-review-link"
                  onClick={() => {
                    setInvoiceSameAsShipping(false);
                    setStep(2);
                  }}
                >
                  Use a different address
                </button>
              )}
            </div>
          </details>
          {invoiceNeedsOwnAddress && (
            <details className="checkout-review-section checkout-review-details">
              <summary className="checkout-review-summary">
                <h2>Invoice address</h2>
                <ChevronDown size={15} aria-hidden="true" />
              </summary>
              <div className="checkout-review-content">
                <div className="checkout-review-address">
                  <div>
                    <p>
                      {invoice.firstName} {invoice.lastName}, {invoice.street}
                    </p>
                    <p>{invoice.state}, Tunisia, {invoice.postalCode}</p>
                  </div>
                  <button type="button" onClick={() => setStep(2)}>Edit</button>
                </div>
              </div>
            </details>
          )}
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
              <span>Card number <i>*</i></span>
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
                  onChange={(event) => {
                    setCouponInput(event.target.value);
                    setCouponError("");
                  }}
                  placeholder="Enter promo code"
                />
                <button type="button" disabled={quoteLoading} onClick={applyCoupon}>Apply</button>
              </div>
              {couponError && (
                <small className="checkout-inline-error" role="alert">
                  {couponError}
                </small>
              )}
              {couponNotice && <small className="checkout-coupon-success">{couponNotice}</small>}
            </div>
            {quoteError && <p className="checkout-inline-error" role="alert">{quoteError}</p>}
            {quote && <OrderTotals quote={quote} />}
            <div className="checkout-form-actions">
              <button
                type="submit"
                className="checkout-primary-button checkout-pay-button"
                disabled={submitting || quoteLoading || !quote}
              >
                {submitting ? "Verifying payment…" : "Pay now"}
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
        <div className="checkout-success-banner" role="status">
          <CheckCircle2 size={22} aria-hidden="true" />
          <div>
            <h1>Product purchased successfully!</h1>
            <p>Order {order.orderNumber}</p>
          </div>
        </div>

        <section className="checkout-success-summary">
          <h2>Order summary</h2>
          <PurchasedOrderItems items={order.items} />

          <section className="checkout-success-section">
            <h3>Delivery method</h3>
            <div className="checkout-success-info-row">
              <span>{order.deliveryMethod === "ship" ? "Ship" : "Pick up"}</span>
              {order.deliveryMethod === "ship" ? (
                <Truck size={17} aria-hidden="true" />
              ) : (
                <MapPin size={17} aria-hidden="true" />
              )}
            </div>
          </section>

          {order.deliveryMethod === "ship" && order.shippingAddress && (
            <section className="checkout-success-section">
              <h3>Address</h3>
              <div className="checkout-success-address">
                <strong>
                  {order.shippingAddress.firstName} {order.shippingAddress.lastName},{" "}
                  {order.shippingAddress.street}
                </strong>
                <span>
                  {order.shippingAddress.state}, {order.shippingAddress.postalCode}, Tunisia
                </span>
              </div>
            </section>
          )}

          <section className="checkout-success-section">
            <h3>Payment</h3>
            <div className="checkout-success-payment">
              <span>Pay with credit card</span>
              <span className="checkout-success-card-brands" aria-label="Accepted cards">
                <b>VISA</b><b>Mastercard</b>
              </span>
            </div>
          </section>

          <OrderTotals quote={order} completed />
          <button
            type="button"
            className="checkout-success-shop-button"
            onClick={() => navigate("/products")}
          >
            Back to Shopping
          </button>
        </section>
      </section>
    );
  }

  return (
    <div className="checkout-page">
      <CheckoutHeader navigate={navigate} />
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
            <div className={`checkout-content-grid${order ? " checkout-content-success" : ""}`}>
              {order ? (
                <>
                  {renderSuccess()}
                  <aside className="checkout-success-help">
                    <CheckoutHelpCard />
                  </aside>
                </>
              ) : (
                <>
                  <section className="checkout-form-card">
                    <CheckoutStepper step={step} onStepChange={setStep} />
                    {step === 1
                      ? renderPersonalStep()
                      : step === 2
                        ? renderDeliveryStep()
                        : renderPaymentStep()}
                  </section>
                  <CheckoutSummary />
                </>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
