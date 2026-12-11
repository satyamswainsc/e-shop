import { useEffect, useState } from "react";
import axios from "axios";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Share2,
  ShoppingCart,
  UserRound,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import ShopInfoSections from "../components/ShopInfoSections";
import { getComparisonIds, saveComparisonIds } from "../utils/comparisonStorage";
import "./ProductDetail.css";

const API = "http://localhost:5000/api/products";
const CUSTOMER_API = "http://localhost:5000/api";
const accordionSections = [
  { id: "overview", title: "Overview" },
  { id: "specifications", title: "Specification" },
  { id: "delivery", title: "Delivery scope" },
  { id: "returns", title: "Returns" },
];

function authConfig() {
  return {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
    },
  };
}

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || error.message || fallback;
}

function ProductDetail({ productId }) {
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [relatedLoading, setRelatedLoading] = useState(true);
  const [error, setError] = useState("");
  const [relatedError, setRelatedError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [activeImage, setActiveImage] = useState(0);
  const [expandedSection, setExpandedSection] = useState("overview");
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [isCompared, setIsCompared] = useState(() =>
    getComparisonIds().includes(productId)
  );
  const [cartQuantity, setCartQuantity] = useState(0);
  const [actionLoading, setActionLoading] = useState("");
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    axios
      .get(`${API}/${encodeURIComponent(productId)}`, {
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!data || data.id !== productId) {
          throw new Error("The product service returned an invalid response.");
        }
        if (active) {
          setProduct(data);
          setActiveImage(0);
        }
      })
      .catch((requestError) => {
        if (active && !axios.isCancel(requestError)) {
          setProduct(null);
          setError(
            getErrorMessage(requestError, "This product could not be loaded.")
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [productId, retryCount]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    axios
      .get(API, { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The product service returned an invalid response.");
        }
        if (active) {
          setRelatedProducts(data.filter((item) => item.id !== productId));
          setRelatedError("");
        }
      })
      .catch((requestError) => {
        if (active && !axios.isCancel(requestError)) {
          setRelatedProducts([]);
          setRelatedError(
            getErrorMessage(requestError, "Related products could not be loaded.")
          );
        }
      })
      .finally(() => {
        if (active) setRelatedLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [productId, retryCount]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const config = { ...authConfig(), signal: controller.signal };

    Promise.all([
      axios.get(`${CUSTOMER_API}/wishlist`, config),
      axios.get(`${CUSTOMER_API}/cart`, config),
    ])
      .then(([wishlistResponse, cartResponse]) => {
        if (!active) return;
        const wishlistItems = wishlistResponse.data.items;
        const cartItems = cartResponse.data.items;

        if (!Array.isArray(wishlistItems) || !Array.isArray(cartItems)) {
          throw new Error("Your saved shopping data could not be read.");
        }

        setIsWishlisted(wishlistItems.some((item) => item.id === productId));
        setCartQuantity(
          cartItems.find((item) => item.id === productId)?.quantity || 0
        );
      })
      .catch((requestError) => {
        if (active && !axios.isCancel(requestError)) {
          setToast({
            kind: "error",
            message: getErrorMessage(
              requestError,
              "Your saved shopping data could not be loaded."
            ),
          });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [productId]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const images = product
    ? [...new Set([product.image, ...(Array.isArray(product.images) ? product.images : [])].filter(Boolean))]
    : [];
  const recommendations = product
    ? relatedProducts
        .filter(
          (item) =>
            item.brand === product.brand || item.category === product.category
        )
        .slice(0, 6)
    : [];
  const displayedRecommendations =
    recommendations.length > 0
      ? recommendations
      : relatedProducts.slice(0, 6);

  function showActionError(requestError, fallback) {
    setToast({
      kind: "error",
      message: getErrorMessage(requestError, fallback),
    });
  }

  async function toggleWishlist() {
    if (!product || actionLoading) return;
    setActionLoading("wishlist");

    try {
      if (isWishlisted) {
        await axios.delete(
          `${CUSTOMER_API}/wishlist/${encodeURIComponent(product.id)}`,
          authConfig()
        );
        setIsWishlisted(false);
        setToast({ kind: "success", message: "The product was removed from your wishlist." });
      } else {
        const { data } = await axios.post(
          `${CUSTOMER_API}/wishlist/${encodeURIComponent(product.id)}`,
          {},
          authConfig()
        );
        setIsWishlisted(true);
        setToast({
          kind: "success",
          message: data.alreadySaved
            ? "The product is already in your wishlist."
            : "The product was added to your wishlist.",
        });
      }
    } catch (requestError) {
      showActionError(requestError, "Your wishlist could not be updated.");
    } finally {
      setActionLoading("");
    }
  }

  async function addToCart() {
    if (!product || actionLoading) return;
    setActionLoading("cart");

    try {
      const { data } = await axios.post(
        `${CUSTOMER_API}/cart/${encodeURIComponent(product.id)}`,
        {},
        authConfig()
      );
      const item = data.items.find((entry) => entry.id === product.id);
      setCartQuantity(item?.quantity || cartQuantity + 1);
      setToast({ kind: "success", message: "Item successfully added to cart." });
    } catch (requestError) {
      showActionError(requestError, "The product could not be added to your cart.");
    } finally {
      setActionLoading("");
    }
  }

  function toggleComparison() {
    if (!product) return;
    const currentIds = getComparisonIds();
    const alreadyCompared = currentIds.includes(product.id);
    const nextIds = alreadyCompared
      ? currentIds.filter((id) => id !== product.id)
      : [...currentIds, product.id];

    if (!alreadyCompared && currentIds.length >= 2) {
      setToast({
        kind: "error",
        message: "You can compare up to two products at a time.",
      });
      return;
    }

    try {
      saveComparisonIds(nextIds);
      setIsCompared(!alreadyCompared);
      setToast({
        kind: "success",
        message: alreadyCompared
          ? "The product was removed from your comparison list."
          : "The product was added to",
        linkLabel: alreadyCompared ? "" : "your comparison list",
      });
    } catch (storageError) {
      console.error("Unable to update comparison list", storageError);
      setToast({
        kind: "error",
        message: "Your comparison list could not be updated.",
      });
    }
  }

  function shareByEmail() {
    if (!product) return;
    const productUrl = `${window.location.origin}/products/${product.id}`;
    const subject = encodeURIComponent(`Check out ${product.title}`);
    const body = encodeURIComponent(`I found this product on E-Shop: ${productUrl}`);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  }

  function moveGallery(direction) {
    setActiveImage((index) => (index + direction + images.length) % images.length);
  }

  function retryProduct() {
    setError("");
    setLoading(true);
    setRetryCount((count) => count + 1);
  }

  function openProduct(productToOpen) {
    navigate(`/products/${productToOpen.id}`);
  }

  return (
    <div className="product-detail-page">
      <header className="detail-header">
        <div className="detail-topline">
          <div className="detail-header-inner">
            <span>Personal</span>
          </div>
        </div>
        <div className="detail-header-inner detail-mainline">
          <button type="button" className="detail-logo" onClick={() => navigate("/dashboard")}>
            E-Shop
          </button>
          <div className="detail-header-actions">
            <button type="button" onClick={() => navigate("/dashboard")}>
              <UserRound size={16} /> <span>My Account</span>
            </button>
            <button
              type="button"
              aria-label="My cart"
              onClick={() => navigate("/cart")}
            >
              <ShoppingCart size={18} />
              {cartQuantity > 0 && <span className="detail-cart-count">{cartQuantity}</span>}
            </button>
          </div>
        </div>
      </header>

      <main className="product-detail-layout">
        <nav className="detail-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={() => navigate("/dashboard")}>Homepage</button>
          <span>›</span>
          <button type="button" onClick={() => navigate("/products")}>Exclusive Devices</button>
          <span>›</span>
          <span>{product?.title || "Product"}</span>
        </nav>

        {loading ? (
          <div className="detail-state" role="status">Loading product…</div>
        ) : error ? (
          <div className="detail-state detail-error" role="alert">
            <strong>We couldn’t load this product</strong>
            <p>{error}</p>
            <div>
              <button type="button" onClick={retryProduct}>Try again</button>
              <button type="button" className="detail-secondary-button" onClick={() => navigate("/products")}>
                Back to products
              </button>
            </div>
          </div>
        ) : product ? (
          <>
            <section className="product-detail-main">
              <div className="detail-gallery-column">
                <div className="detail-gallery-main">
                  {product.badge && <span className="detail-product-badge">{product.badge}</span>}
                  <img
                    className="detail-main-image"
                    src={images[activeImage]}
                    alt={`${product.title} view ${activeImage + 1}`}
                    onError={(event) => {
                      event.currentTarget.style.visibility = "hidden";
                    }}
                  />
                  <div className="detail-gallery-actions">
                    <button
                      type="button"
                      className={isWishlisted ? "detail-icon-button active" : "detail-icon-button"}
                      aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                      disabled={actionLoading === "wishlist"}
                      onClick={toggleWishlist}
                    >
                      <Heart size={19} fill={isWishlisted ? "currentColor" : "none"} />
                    </button>
                    <button
                      type="button"
                      className="detail-icon-button"
                      aria-label="Share product by email"
                      onClick={shareByEmail}
                    >
                      <Share2 size={18} />
                    </button>
                    <button
                      type="button"
                      className={isCompared ? "detail-icon-button active" : "detail-icon-button"}
                      aria-label={isCompared ? "Remove from comparison" : "Add to comparison"}
                      onClick={toggleComparison}
                    >
                      {isCompared ? <Check size={18} /> : <ArrowLeftRight size={18} />}
                    </button>
                  </div>
                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="detail-gallery-arrow previous"
                        aria-label="Previous product image"
                        onClick={() => moveGallery(-1)}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        className="detail-gallery-arrow next"
                        aria-label="Next product image"
                        onClick={() => moveGallery(1)}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </>
                  )}
                  {product.specifications?.["5G"] === "Yes" && (
                    <span className="detail-5g-badge">5G</span>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="detail-thumbnails" aria-label="Product images">
                    {images.map((image, index) => (
                      <button
                        type="button"
                        className={activeImage === index ? "selected" : ""}
                        aria-label={`Show product image ${index + 1}`}
                        aria-pressed={activeImage === index}
                        key={`${product.id}-image-${index}`}
                        onClick={() => setActiveImage(index)}
                      >
                        <img src={image} alt="" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="detail-product-info">
                <span className="detail-brand">{product.brand}</span>
                <h1>{product.title}</h1>
                <div className="detail-price-row">
                  <strong>{Number(product.price).toLocaleString("en-US")} TND</strong>
                  {product.originalPrice > product.price && (
                    <del>{Number(product.originalPrice).toLocaleString("en-US")} TND</del>
                  )}
                </div>
                <p className="detail-rating">
                  <span aria-hidden="true">★</span> {product.rating} / 5
                  <span className="detail-rating-note">Customer rating</span>
                </p>

                <button
                  type="button"
                  className="detail-add-cart"
                  disabled={actionLoading === "cart"}
                  onClick={addToCart}
                >
                  <ShoppingCart size={15} />
                  {actionLoading === "cart" ? "Adding…" : "Add to Cart"}
                </button>
                {cartQuantity > 0 && (
                  <p className="detail-cart-note">{cartQuantity} in your cart</p>
                )}

                <div className="detail-accordion">
                  {accordionSections.map((section) => (
                    <section className="detail-accordion-section" key={section.id}>
                      <button
                        type="button"
                        aria-expanded={expandedSection === section.id}
                        onClick={() =>
                          setExpandedSection(
                            expandedSection === section.id ? "" : section.id
                          )
                        }
                      >
                        <strong>{section.title}</strong>
                        <ChevronDown
                          size={15}
                          className={expandedSection === section.id ? "expanded" : ""}
                        />
                      </button>

                      {expandedSection === section.id && (
                        <div className="detail-accordion-content">
                          {section.id === "overview" && (
                            <p>{product.description || "Product overview is not available."}</p>
                          )}
                          {section.id === "specifications" && (
                            Object.keys(product.specifications || {}).length > 0 ? (
                              <dl className="detail-specification-list">
                                {Object.entries(product.specifications).map(([label, value]) => (
                                  <div key={label}>
                                    <dt>{label}</dt>
                                    <dd>{String(value)}</dd>
                                  </div>
                                ))}
                              </dl>
                            ) : (
                              <p>Specifications are not available for this product.</p>
                            )
                          )}
                          {section.id === "delivery" && (
                            <p>Delivery options and estimated dates are shown during checkout for your location.</p>
                          )}
                          {section.id === "returns" && (
                            <p>For return eligibility and support, please contact our customer care team.</p>
                          )}
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              </div>
            </section>

            <section className="detail-related-section">
              <div className="detail-related-heading">
                <h2>Pairs well with</h2>
                <button type="button" onClick={() => navigate("/products")}>View all</button>
              </div>
              {relatedLoading ? (
                <p className="detail-related-message">Finding similar products…</p>
              ) : relatedError ? (
                <p className="detail-related-message detail-related-error" role="alert">
                  {relatedError}
                </p>
              ) : displayedRecommendations.length === 0 ? (
                <p className="detail-related-message">No related products are available right now.</p>
              ) : (
                <div className="detail-related-row">
                  {displayedRecommendations.map((item) => (
                    <article className="detail-related-card" key={item.id}>
                      <button
                        type="button"
                        className="detail-related-image"
                        onClick={() => openProduct(item)}
                        aria-label={`View ${item.title}`}
                      >
                        <img src={item.image} alt={item.title} loading="lazy" />
                      </button>
                      <span>{item.brand}</span>
                      <h3>{item.title}</h3>
                      <strong>{Number(item.price).toLocaleString("en-US")} TND</strong>
                      <button
                        type="button"
                        className="detail-related-view"
                        onClick={() => openProduct(item)}
                      >
                        View product
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}

        <ShopInfoSections />
      </main>

      <footer className="detail-footer">
        <span className="detail-logo">E-Shop</span>
        <span>© 2026 E-Shop Tunisia. All rights reserved.</span>
      </footer>

      {toast && (
        <div
          className={`detail-toast ${toast.kind === "error" ? "error" : "success"}`}
          role={toast.kind === "error" ? "alert" : "status"}
        >
          <span className="detail-toast-mark">
            {toast.kind === "error" ? <X size={14} /> : <Check size={14} />}
          </span>
          <span className="detail-toast-message">
            {toast.message}
            {toast.linkLabel && (
              <>
                {" "}
                <button
                  type="button"
                  className="detail-toast-link"
                  onClick={() => navigate("/compare")}
                >
                  {toast.linkLabel}
                </button>
              </>
            )}
          </span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default ProductDetail;
