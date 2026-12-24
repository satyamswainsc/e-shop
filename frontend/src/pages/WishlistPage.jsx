import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  ChevronRight,
  Heart,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import CartHeaderButton from "../components/CartHeaderButton";
import NotificationToast from "../components/NotificationToast";
import ShopInfoSections from "../components/ShopInfoSections";
import { notifyCartUpdated } from "../utils/cartEvents";
import "./WishlistPage.css";

const API = "http://localhost:5000/api";
const PRODUCTS_API = `${API}/products`;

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

function getCartProductIds(data) {
  if (
    !Array.isArray(data?.items) ||
    data.items.some((item) => !item || typeof item.id !== "string")
  ) {
    throw new Error("The cart service returned an invalid response.");
  }

  return data.items.map((item) => item.id);
}

export default function WishlistPage() {
  const navigate = useNavigate();
  const [wishlistItems, setWishlistItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(true);
  const [recommendationsError, setRecommendationsError] = useState("");
  const [busyItemId, setBusyItemId] = useState("");
  const [addedToCartIds, setAddedToCartIds] = useState([]);
  const [cartStatusLoading, setCartStatusLoading] = useState(true);
  const [cartStatusError, setCartStatusError] = useState("");
  const [cartRetryCount, setCartRetryCount] = useState(0);
  const [toast, setToast] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    axios
      .get(`${API}/wishlist`, authConfig(controller.signal))
      .then(({ data }) => {
        if (!Array.isArray(data.items)) {
          throw new Error("The wishlist service returned an invalid response.");
        }
        setWishlistItems(data.items);
        setError("");
      })
      .catch((requestError) => {
        if (!axios.isCancel(requestError)) {
          setWishlistItems([]);
          setError(getErrorMessage(requestError, "Your wishlist could not be loaded."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [retryCount]);

  useEffect(() => {
    const controller = new AbortController();

    axios
      .get(`${API}/cart`, authConfig(controller.signal))
      .then(({ data }) => {
        setAddedToCartIds(getCartProductIds(data));
        setCartStatusError("");
      })
      .catch((requestError) => {
        if (!axios.isCancel(requestError)) {
          setCartStatusError(
            getErrorMessage(requestError, "Your cart status could not be checked.")
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCartStatusLoading(false);
      });

    return () => controller.abort();
  }, [cartRetryCount]);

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
      .catch((requestError) => {
        if (!axios.isCancel(requestError)) {
          setRecommendations([]);
          setRecommendationsError(
            getErrorMessage(requestError, "Recommendations could not be loaded.")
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

  const recommendedProducts = useMemo(() => {
    const savedIds = new Set(wishlistItems.map((product) => product.id));
    return recommendations.filter((product) => !savedIds.has(product.id)).slice(0, 6);
  }, [recommendations, wishlistItems]);

  function retryWishlist() {
    setLoading(true);
    setError("");
    setRetryCount((count) => count + 1);
  }

  function retryCartStatus() {
    setCartStatusLoading(true);
    setCartStatusError("");
    setCartRetryCount((count) => count + 1);
  }

  async function removeFromWishlist(product) {
    if (busyItemId) return;
    setBusyItemId(product.id);

    try {
      await axios.delete(
        `${API}/wishlist/${encodeURIComponent(product.id)}`,
        authConfig()
      );
      setWishlistItems((items) => items.filter((item) => item.id !== product.id));
      setToast({
        kind: "success",
        message: `${product.title} was removed from your wishlist.`,
        linkLabel: "Browse products",
        linkTo: "/products",
      });
    } catch (requestError) {
      setToast({
        kind: "error",
        message: getErrorMessage(
          requestError,
          "The product could not be removed from your wishlist."
        ),
      });
    } finally {
      setBusyItemId("");
    }
  }

  async function addToCart(product) {
    if (
      busyItemId ||
      cartStatusLoading ||
      cartStatusError ||
      addedToCartIds.includes(product.id)
    ) {
      return;
    }
    setBusyItemId(product.id);

    try {
      const { data } = await axios.post(
        `${API}/cart/${encodeURIComponent(product.id)}`,
        {},
        authConfig()
      );
      const cartProductIds = getCartProductIds(data);
      if (!cartProductIds.includes(product.id)) {
        throw new Error("The cart response did not include the added product.");
      }

      notifyCartUpdated(data);
      setAddedToCartIds(cartProductIds);
      setToast({
        kind: "success",
        message: `${product.title} added to cart.`,
        linkLabel: "View cart",
        linkTo: "/cart",
      });
    } catch (requestError) {
      setToast({
        kind: "error",
        message: getErrorMessage(requestError, "The product could not be added to your cart."),
      });
    } finally {
      setBusyItemId("");
    }
  }

  function goToProduct(product) {
    navigate(`/products/${product.id}`);
  }

  function continueShopping() {
    navigate("/products");
  }

  return (
    <div className="wishlist-page">
      <header className="wishlist-header">
        <div className="wishlist-topline">
          <div className="wishlist-header-inner">
            <span>Personal</span>
          </div>
        </div>
        <div className="wishlist-header-inner wishlist-mainline">
          <button
            type="button"
            className="wishlist-logo"
            onClick={() => navigate("/dashboard")}
          >
            E-Shop
          </button>
          <div className="wishlist-header-actions">
            <CartHeaderButton className="wishlist-header-cart" />
          </div>
        </div>
      </header>

      <main className="wishlist-layout">
        <nav className="wishlist-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={() => navigate("/dashboard")}>Homepage</button>
          <ChevronRight size={13} aria-hidden="true" />
          <span>My Wishlist</span>
        </nav>

        {cartStatusError && (
          <div className="wishlist-cart-status-error" role="alert">
            <span>Cart status could not be checked. {cartStatusError}</span>
            <button type="button" onClick={retryCartStatus}>Retry</button>
          </div>
        )}

        {loading ? (
          <div className="wishlist-state" role="status">Loading your wishlist…</div>
        ) : error ? (
          <section className="wishlist-load-error" role="alert">
            <AlertCircle size={22} />
            <strong>We couldn’t load your wishlist</strong>
            <p>{error}</p>
            <button type="button" onClick={retryWishlist}>Try again</button>
          </section>
        ) : (
          <section className={`wishlist-panel${wishlistItems.length ? " has-items" : ""}`}>
            <h1>Total items in my wishlist ({wishlistItems.length})</h1>
            {wishlistItems.length === 0 ? (
              <div className="wishlist-empty">
                <span className="wishlist-empty-icon"><Heart size={18} /></span>
                <p>There are no items in your wishlist</p>
                <button
                  type="button"
                  className="wishlist-primary-button"
                  onClick={continueShopping}
                >
                  Continue shopping
                </button>
              </div>
            ) : (
              <div className="wishlist-item-grid">
                {wishlistItems.map((product) => {
                  const specifications = product.specifications || {};
                  const capacity =
                    specifications.Memory ||
                    specifications.Storage ||
                    specifications.Capacity;
                  const color = specifications.Color || specifications.Colour;
                  const busy = busyItemId === product.id;
                  const addedToCart = addedToCartIds.includes(product.id);

                  return (
                    <article className="wishlist-item" key={product.id}>
                      <button
                        type="button"
                        className="wishlist-remove-button"
                        aria-label={`Remove ${product.title} from wishlist`}
                        disabled={Boolean(busyItemId)}
                        onClick={() => removeFromWishlist(product)}
                      >
                        <X size={14} />
                      </button>
                      <button
                        type="button"
                        className="wishlist-item-image"
                        aria-label={`View ${product.title}`}
                        onClick={() => goToProduct(product)}
                      >
                        <img
                          src={product.image}
                          alt={product.title}
                          onError={(event) => {
                            event.currentTarget.style.visibility = "hidden";
                          }}
                        />
                      </button>
                      <div className="wishlist-item-details">
                        <span className="wishlist-item-brand">{product.brand}</span>
                        <button
                          type="button"
                          className="wishlist-item-title"
                          onClick={() => goToProduct(product)}
                        >
                          {product.title}
                        </button>
                        <strong>{formatCurrency(product.price)}</strong>
                        {(color || capacity) && (
                          <div className="wishlist-item-specs">
                            {color && <span>Color: {color}</span>}
                            {capacity && <span>Capacity: {capacity}</span>}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className={`wishlist-add-cart${addedToCart ? " added" : ""}`}
                        disabled={
                          Boolean(busyItemId) || cartStatusLoading || addedToCart
                        }
                        onClick={() =>
                          cartStatusError
                            ? retryCartStatus()
                            : addToCart(product)
                        }
                      >
                        {addedToCart
                          ? "Added to cart"
                          : busy
                            ? "Adding…"
                            : cartStatusLoading
                              ? "Checking cart…"
                              : cartStatusError
                                ? "Retry cart check"
                                : "Add to cart"}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <section className="wishlist-recommendations">
          <div className="wishlist-section-heading">
            <h2>You might also like <span aria-hidden="true">🔥</span></h2>
            <button type="button" onClick={() => navigate("/products")}>View all</button>
          </div>
          {recommendationsLoading ? (
            <p className="wishlist-recommendations-message" role="status">Loading recommendations…</p>
          ) : recommendationsError ? (
            <p className="wishlist-recommendations-message" role="alert">
              {recommendationsError}
            </p>
          ) : recommendedProducts.length === 0 ? (
            <p className="wishlist-recommendations-message">
              No recommendations are available right now.
            </p>
          ) : (
            <div className="wishlist-recommendations-row">
              {recommendedProducts.map((product) => (
                <article className="wishlist-recommendation-card" key={product.id}>
                  <button
                    type="button"
                    className="wishlist-recommendation-image"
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
                    className="wishlist-recommendation-title"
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
