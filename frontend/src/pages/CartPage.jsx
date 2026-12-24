import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  ChevronRight,
  Minus,
  PackageOpen,
  Plus,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import CartHeaderButton from "../components/CartHeaderButton";
import ShopInfoSections from "../components/ShopInfoSections";
import NotificationToast from "../components/NotificationToast";
import { notifyCartUpdated } from "../utils/cartEvents";
import "./CartPage.css";

const CUSTOMER_API = "http://localhost:5000/api";
const PRODUCTS_API = "http://localhost:5000/api/products";
const CART_QUANTITY_LIMIT = 5;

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

function isCartSummary(data) {
  return (
    data &&
    Array.isArray(data.items) &&
    ["subtotal", "shipping", "tax", "taxStamp", "total"].every((key) =>
      Number.isFinite(Number(data[key]))
    )
  );
}

export default function CartPage() {
  const navigate = useNavigate();
  const [cart, setCart] = useState(null);
  const [cartLoading, setCartLoading] = useState(true);
  const [cartError, setCartError] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(true);
  const [recommendationsError, setRecommendationsError] = useState("");
  const [busyProductId, setBusyProductId] = useState("");
  const [toast, setToast] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    axios
      .get(`${CUSTOMER_API}/cart`, authConfig(controller.signal))
      .then(({ data }) => {
        if (!isCartSummary(data)) {
          throw new Error("The cart service returned an invalid response.");
        }
        setCart(data);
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
  }, [retryCount]);

  useEffect(() => {
    const controller = new AbortController();

    axios
      .get(PRODUCTS_API, { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The product service returned an invalid response.");
        }
        setRecommendations(data);
        setRecommendationsError("");
      })
      .catch((error) => {
        if (!axios.isCancel(error)) {
          setRecommendations([]);
          setRecommendationsError(
            getErrorMessage(error, "Recommendations could not be loaded.")
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRecommendationsLoading(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const itemCount = useMemo(
    () => (cart?.items || []).reduce((total, item) => total + item.quantity, 0),
    [cart]
  );

  const recommendedProducts = useMemo(() => {
    const cartIds = new Set((cart?.items || []).map((item) => item.id));
    return recommendations.filter((product) => !cartIds.has(product.id)).slice(0, 6);
  }, [cart, recommendations]);

  async function updateQuantity(product, quantity) {
    if (!cart || busyProductId) return;
    setBusyProductId(product.id);

    try {
      const { data } = await axios.patch(
        `${CUSTOMER_API}/cart/${encodeURIComponent(product.id)}`,
        { quantity },
        authConfig()
      );
      if (!isCartSummary(data)) {
        throw new Error("The cart service returned an invalid response.");
      }
      setCart(data);
      notifyCartUpdated(data);
      setToast({
        kind: "success",
        message: `${product.title} quantity updated.`,
        linkLabel: "Continue to checkout",
        linkTo: "/checkout",
      });
    } catch (error) {
      setToast({
        kind: "error",
        message: getErrorMessage(error, "The quantity could not be updated."),
      });
    } finally {
      setBusyProductId("");
    }
  }

  async function removeProduct(product) {
    if (!cart || busyProductId) return;
    setBusyProductId(product.id);

    try {
      const { data } = await axios.delete(
        `${CUSTOMER_API}/cart/${encodeURIComponent(product.id)}`,
        authConfig()
      );
      if (!isCartSummary(data)) {
        throw new Error("The cart service returned an invalid response.");
      }
      setCart(data);
      notifyCartUpdated(data);
      setToast({
        kind: "success",
        message: `${product.title} was removed from your cart.`,
        linkLabel: "Continue shopping",
        linkTo: "/products",
      });
    } catch (error) {
      setToast({
        kind: "error",
        message: getErrorMessage(error, "The item could not be removed from your cart."),
      });
    } finally {
      setBusyProductId("");
    }
  }

  function continueShopping() {
    navigate("/products");
  }

  function retryCart() {
    setCartLoading(true);
    setCartError("");
    setRetryCount((count) => count + 1);
  }

  function goToProduct(product) {
    navigate(`/products/${product.id}`);
  }

  function handleCheckout() {
    navigate("/checkout");
  }

  return (
    <div className="cart-page">
      <header className="cart-header">
        <div className="cart-topline">
          <div className="cart-header-inner">
            <span>Personal</span>
          </div>
        </div>
        <div className="cart-header-inner cart-mainline">
          <button
            type="button"
            className="cart-logo"
            onClick={() => navigate("/dashboard")}
          >
            E-Shop
          </button>
          <div className="cart-header-actions">
            <CartHeaderButton className="cart-header-cart" current />
          </div>
        </div>
      </header>

      <main className="cart-layout">
        <nav className="cart-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={() => navigate("/dashboard")}>Homepage</button>
          <ChevronRight size={13} aria-hidden="true" />
          <span>My Cart</span>
        </nav>

        {cartLoading ? (
          <div className="cart-state" role="status">Loading your cart…</div>
        ) : cartError ? (
          <section className="cart-load-error" role="alert">
            <AlertCircle size={22} />
            <strong>We couldn’t load your cart</strong>
            <p>{cartError}</p>
            <button type="button" onClick={retryCart}>
              Try again
            </button>
          </section>
        ) : cart ? (
          <>
            <section className={`cart-overview${cart.items.length ? " has-items" : ""}`}>
              <div className="cart-items-panel">
                <h1>Total items in my cart ({itemCount})</h1>
                {cart.items.length === 0 ? (
                  <div className="cart-empty">
                    <span className="cart-empty-icon"><PackageOpen size={19} /></span>
                    <p>There are no items in your cart</p>
                    <button type="button" className="cart-primary-button" onClick={continueShopping}>
                      Continue shopping
                    </button>
                  </div>
                ) : (
                  <div className="cart-item-list">
                    {cart.items.map((item) => {
                      const specifications = item.specifications || {};
                      const capacity =
                        specifications.Memory ||
                        specifications.Storage ||
                        specifications.Capacity;
                      const color = specifications.Color || specifications.Colour;
                      const busy = busyProductId === item.id;

                      return (
                        <article className="cart-item" key={item.id}>
                          <button
                            type="button"
                            className="cart-remove-button"
                            aria-label={`Remove ${item.title} from cart`}
                            disabled={Boolean(busyProductId)}
                            onClick={() => removeProduct(item)}
                          >
                            <X size={15} />
                          </button>
                          <button
                            type="button"
                            className="cart-item-image"
                            onClick={() => goToProduct(item)}
                            aria-label={`View ${item.title}`}
                          >
                            <img
                              src={item.image}
                              alt={item.title}
                              onError={(event) => {
                                event.currentTarget.style.visibility = "hidden";
                              }}
                            />
                          </button>
                          <div className="cart-item-details">
                            <span className="cart-item-brand">{item.brand}</span>
                            <button
                              type="button"
                              className="cart-item-title"
                              onClick={() => goToProduct(item)}
                            >
                              {item.title}
                            </button>
                            <strong className="cart-item-price">{formatCurrency(item.price)}</strong>
                            {(color || capacity) && (
                              <div className="cart-item-specs">
                                {color && <span>Color: {color}</span>}
                                {capacity && <span>Capacity: {capacity}</span>}
                              </div>
                            )}
                          </div>
                          <div className="cart-item-controls">
                            <button
                              type="button"
                              aria-label={`Decrease ${item.title} quantity`}
                              disabled={Boolean(busyProductId) || item.quantity <= 1}
                              onClick={() => updateQuantity(item, item.quantity - 1)}
                            >
                              <Minus size={13} />
                            </button>
                            <span aria-label={`Quantity ${item.quantity}`}>{item.quantity}</span>
                            <button
                              type="button"
                              aria-label={`Increase ${item.title} quantity`}
                              disabled={Boolean(busyProductId) || item.quantity >= CART_QUANTITY_LIMIT}
                              onClick={() => updateQuantity(item, item.quantity + 1)}
                            >
                              <Plus size={13} />
                            </button>
                            {busy && <span className="cart-item-updating">Updating…</span>}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              <aside className="cart-summary" aria-label="Order summary">
                <h2>Summary</h2>
                <dl>
                  <div>
                    <dt>Subtotal</dt>
                    <dd>{formatCurrency(cart.subtotal)}</dd>
                  </div>
                  <div>
                    <dt>Shipping</dt>
                    <dd>
                      {cart.items.length > 0 && Number(cart.shipping) === 0
                        ? "Free"
                        : formatCurrency(cart.shipping)}
                    </dd>
                  </div>
                  <div>
                    <dt>Tax</dt>
                    <dd>{formatCurrency(cart.tax)}</dd>
                  </div>
                  <div>
                    <dt>Tax stamp</dt>
                    <dd>{formatCurrency(cart.taxStamp)}</dd>
                  </div>
                </dl>
                <div className="cart-summary-total">
                  <span>Total</span>
                  <strong>{formatCurrency(cart.total)}</strong>
                </div>
                <p className="cart-tax-note">Including tax and tax stamp</p>
                <button
                  type="button"
                  className="cart-primary-button cart-checkout-button"
                  disabled={cart.items.length === 0 || Boolean(busyProductId)}
                  onClick={handleCheckout}
                >
                  Proceed to checkout
                </button>
                {cart.items.length > 0 && (
                  <button type="button" className="cart-continue-button" onClick={continueShopping}>
                    Continue shopping
                  </button>
                )}
              </aside>
            </section>

            <section className="cart-recommendations">
              <div className="cart-section-heading">
                <h2>You might also like <span aria-hidden="true">🔥</span></h2>
                <button type="button" onClick={() => navigate("/products")}>View all</button>
              </div>
              {recommendationsLoading ? (
                <p className="cart-recommendations-message" role="status">Loading recommendations…</p>
              ) : recommendationsError ? (
                <p className="cart-recommendations-message" role="alert">{recommendationsError}</p>
              ) : recommendedProducts.length === 0 ? (
                <p className="cart-recommendations-message">No recommendations are available right now.</p>
              ) : (
                <div className="cart-recommendations-row">
                  {recommendedProducts.map((product) => (
                    <article className="cart-recommendation-card" key={product.id}>
                      <button
                        type="button"
                        className="cart-recommendation-image"
                        aria-label={`View ${product.title}`}
                        onClick={() => goToProduct(product)}
                      >
                        <img
                          src={product.image}
                          alt={product.title}
                          loading="lazy"
                          onError={(event) => {
                            event.currentTarget.style.visibility = "hidden";
                          }}
                        />
                      </button>
                      <span>{product.brand}</span>
                      <button
                        type="button"
                        className="cart-recommendation-title"
                        onClick={() => goToProduct(product)}
                      >
                        {product.title}
                      </button>
                      <strong>{formatCurrency(product.price)}</strong>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}

        <ShopInfoSections />
      </main>

      {toast && (
        <NotificationToast
          kind={toast.kind}
          message={toast.message}
          linkLabel={toast.linkLabel}
          onAction={() => toast.linkTo && navigate(toast.linkTo)}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}
