import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  Check,
  Heart,
  Image as ImageIcon,
  Search,
  X,
} from "lucide-react";

import CartHeaderButton from "../components/CartHeaderButton";
import ShopInfoSections from "../components/ShopInfoSections";
import NotificationToast from "../components/NotificationToast";
import { getComparisonIds, saveComparisonIds } from "../utils/comparisonStorage";
import "./ProductListing.css";

const API = "http://localhost:5000/api/products";
const CUSTOMER_API = "http://localhost:5000/api";
const categoryOptions = [
  "Accessories",
  "Connected Objects",
  "Connectivity",
  "Tablets",
  "Telephones",
];
const categoryTitles = {
  Accessories: "Accessories",
  "Connected Objects": "Connected Objects",
  Connectivity: "Connectivity",
  Tablets: "Tablets",
  Telephones: "Smartphones",
};

function getValues(params, name) {
  return (params.get(name) || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function ProductListing() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const filterKey = searchParams.toString();
  const query = searchParams.get("q") || "";
  const collection = searchParams.get("collection") || "";
  const selectedBrands = getValues(searchParams, "brand");
  const selectedCategories = getValues(searchParams, "category");
  const minimum = searchParams.get("minPrice") || "";
  const maximum = searchParams.get("maxPrice") || "";
  const sort = searchParams.get("sort") || "";
  const newArrivalsOnly = searchParams.get("new") === "true";
  const [priceDrafts, setPriceDrafts] = useState({
    paramsKey: "",
    minimum: "",
    maximum: "",
  });
  const priceParamsKey = JSON.stringify([minimum, maximum]);
  const minimumDraft =
    priceDrafts.paramsKey === priceParamsKey ? priceDrafts.minimum : minimum;
  const maximumDraft =
    priceDrafts.paramsKey === priceParamsKey ? priceDrafts.maximum : maximum;

  const [products, setProducts] = useState([]);
  const [catalogProducts, setCatalogProducts] = useState([]);
  const [brandOptionsLoading, setBrandOptionsLoading] = useState(true);
  const [brandOptionsError, setBrandOptionsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [visibleCount, setVisibleCount] = useState(12);
  const [wishlist, setWishlist] = useState([]);
  const [wishlistActionId, setWishlistActionId] = useState("");
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState(getComparisonIds);
  const [toast, setToast] = useState("");
  const [toastKind, setToastKind] = useState("success");
  const [toastAction, setToastAction] = useState(null);
  const loadMoreRef = useRef(null);
  const productGridRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    axios
      .get(API, { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The catalog service returned an invalid response.");
        }
        setCatalogProducts(data);
        setBrandOptionsError("");
      })
      .catch((requestError) => {
        if (!axios.isCancel(requestError)) {
          const message =
            requestError.response?.data?.message ||
            requestError.message ||
            "Available brands could not be loaded.";
          setBrandOptionsError(message);
          setToastKind("error");
          setToastAction(null);
          setToast(message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setBrandOptionsLoading(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    axios
      .get(`${CUSTOMER_API}/wishlist`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!Array.isArray(data.items)) {
          throw new Error("The wishlist service returned an invalid response.");
        }
        setWishlist(data.items.map((item) => item.id));
      })
      .catch((requestError) => {
        if (!axios.isCancel(requestError)) {
          setToastKind("error");
          setToastAction(null);
          setToast(
            requestError.response?.data?.message || "Your wishlist could not be loaded."
          );
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");

      axios
        .get(`${API}${filterKey ? `?${filterKey}` : ""}`, {
          signal: controller.signal,
        })
        .then(({ data }) => {
          if (!Array.isArray(data)) {
            throw new Error("The product service returned an invalid response.");
          }
          setProducts(data);
          setVisibleCount(12);
        })
        .catch((requestError) => {
          if (!axios.isCancel(requestError)) {
            setProducts([]);
            setError(
              requestError.response?.data?.message ||
                requestError.message ||
                "Products could not be loaded. Please try again."
            );
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 120);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [filterKey]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const priceLimit = useMemo(
    () =>
      catalogProducts.reduce(
        (highest, product) => Math.max(highest, Number(product.price) || 0),
        0
      ),
    [catalogProducts]
  );
  const priceDigits = Math.max(1, String(Math.trunc(priceLimit)).length);
  const priceFilterReady = !brandOptionsLoading && priceLimit > 0;

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || loading || visibleCount >= products.length) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisibleCount((count) => Math.min(count + 12, products.length));
      }
    });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loading, products.length, visibleCount]);

  const activeCollectionTitle = [
    ...(collection === "best-for-you" ? ["Best for You"] : []),
    ...(newArrivalsOnly ? ["New Arrivals"] : []),
  ].join(" · ");
  const activeCategoryTitle = [
    activeCollectionTitle,
    ...(selectedCategories.length === 1
      ? [categoryTitles[selectedCategories[0]] || selectedCategories[0]]
      : []),
  ]
    .filter(Boolean)
    .join(" · ") || "All Products";

  const brandOptions = useMemo(() => {
    return [
      ...new Set(catalogProducts.map((product) => product.brand).filter(Boolean)),
    ].sort((first, second) => first.localeCompare(second));
  }, [catalogProducts]);

  const visibleProducts = useMemo(
    () => products.slice(0, visibleCount),
    [products, visibleCount]
  );

  function updateParams(updates) {
    const next = new URLSearchParams(searchParams);
    const searchWasUpdated = Object.prototype.hasOwnProperty.call(updates, "q");
    const applyingSearch =
      searchWasUpdated && Boolean(String(updates.q || "").trim());
    const applyingFilter = ["brand", "category", "new", "collection"].some((key) =>
      Object.prototype.hasOwnProperty.call(updates, key)
    );

    if (applyingSearch) {
      ["brand", "category", "new", "collection"].forEach((key) => next.delete(key));
    } else if (applyingFilter) {
      next.delete("q");
    }

    Object.entries(updates).forEach(([key, value]) => {
      if (value === "" || value === null || value === undefined) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });
    setSearchParams(next, { replace: true });
  }

  function toggleListParam(name, value) {
    const values = new Set(getValues(searchParams, name));
    if (values.has(value)) values.delete(value);
    else values.add(value);
    updateParams({ [name]: Array.from(values).join(",") });
  }

  function setPrice(param, value) {
    if (!priceFilterReady) return;

    const digits = String(value).replace(/\D/g, "").slice(0, priceDigits);
    if (!digits) {
      updateParams({ [param]: "" });
      return;
    }

    const nextValue = Math.min(Number(digits), priceLimit);
    const currentMinimum = Math.min(Number(minimum) || 0, priceLimit);
    const currentMaximum = maximum
      ? Math.min(Number(maximum), priceLimit)
      : priceLimit;

    if (param === "minPrice") {
      updateParams({
        minPrice: String(Math.min(nextValue, currentMaximum)),
      });
    } else {
      updateParams({
        maxPrice: String(Math.max(nextValue, currentMinimum)),
      });
    }
  }

  function updatePriceDraft(param, value) {
    const digits = value.replace(/\D/g, "").slice(0, priceDigits);
    const boundedDigits =
      digits && Number(digits) > priceLimit ? String(priceLimit) : digits;
    setPriceDrafts({
      paramsKey: priceParamsKey,
      minimum: param === "minPrice" ? boundedDigits : minimumDraft,
      maximum: param === "maxPrice" ? boundedDigits : maximumDraft,
    });
  }

  function resetFilters() {
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  function showToast(message, kind = "success", action = null) {
    setToastKind(kind);
    setToast(message);
    setToastAction(kind === "success" ? action : null);
  }

  async function toggleWishlist(product) {
    if (wishlistActionId) return;
    const alreadySaved = wishlist.includes(product.id);
    setWishlistActionId(product.id);

    try {
      if (alreadySaved) {
        await axios.delete(
          `${CUSTOMER_API}/wishlist/${encodeURIComponent(product.id)}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
            },
          }
        );
        setWishlist((current) => current.filter((id) => id !== product.id));
        showToast(`${product.title} removed from your wishlist`, "success", {
          label: "Browse products",
          path: "/products",
        });
      } else {
        await axios.post(
          `${CUSTOMER_API}/wishlist/${encodeURIComponent(product.id)}`,
          {},
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
            },
          }
        );
        setWishlist((current) => [...new Set([...current, product.id])]);
        showToast(`${product.title} added to your wishlist`, "success", {
          label: "View wishlist",
          path: "/wishlist",
        });
      }
    } catch (requestError) {
      showToast(
        requestError.response?.data?.message || "Your wishlist could not be updated.",
        "error"
      );
    } finally {
      setWishlistActionId("");
    }
  }

  function toggleCompare(product) {
    const alreadySelected = compareIds.includes(product.id);
    let next;

    if (alreadySelected) {
      next = compareIds.filter((id) => id !== product.id);
    } else if (compareIds.length < 2) {
      next = [...compareIds, product.id];
    } else {
      showToast("Choose up to two products to compare", "error");
      return;
    }

    try {
      saveComparisonIds(next);
      setCompareIds(next);
    } catch (error) {
      console.error("Unable to save comparison list", error);
      showToast("Unable to update your comparison list", "error");
    }
  }

  function removeCompareById(productId) {
    try {
      const next = compareIds.filter((id) => id !== productId);
      saveComparisonIds(next);
      setCompareIds(next);
    } catch (error) {
      console.error("Unable to save comparison list", error);
      showToast("Unable to update your comparison list", "error");
    }
  }

  function clearComparison() {
    try {
      saveComparisonIds([]);
      setCompareIds([]);
    } catch (error) {
      console.error("Unable to clear comparison list", error);
      showToast("Unable to update your comparison list", "error");
    }
  }

  function focusProductGrid() {
    productGridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const comparisonProducts = compareIds.map(
    (id) =>
      catalogProducts.find((product) => product.id === id) ||
      products.find((product) => product.id === id) ||
      null
  );

  const hasFilters =
    Boolean(query) ||
    Boolean(collection) ||
    selectedBrands.length > 0 ||
    selectedCategories.length > 0 ||
    Boolean(minimum) ||
    Boolean(maximum) ||
    Boolean(sort) ||
    newArrivalsOnly;

  return (
    <div className={`listing-page${compareMode && compareIds.length ? " comparison-tray-open" : ""}`}>
      <header className="listing-header">
        <div className="listing-topline">
          <div className="listing-header-inner">
            <button type="button" className="listing-personal">Personal</button>
          </div>
        </div>
        <div className="listing-header-inner listing-mainline">
          <button type="button" className="listing-logo" onClick={() => navigate("/dashboard")}>
            E-Shop
          </button>
          <div className="listing-header-actions">
            <CartHeaderButton className="listing-header-cart" />
          </div>
        </div>
      </header>

      <main className="listing-layout">
        <div className="listing-breadcrumb">
          <button type="button" onClick={() => navigate("/dashboard")}>Homepage</button>
          <span>›</span>
          {query.trim() ? (
            <>
              <button type="button" onClick={() => navigate("/dashboard")}>E-Shop</button>
              <span>›</span>
              <span>Search Results</span>
            </>
          ) : (
            <span>{activeCategoryTitle}</span>
          )}
        </div>

        <div className="listing-columns">
          <aside className="listing-sidebar" aria-label="Product filters">
            <div className="sidebar-heading">
              <h1>Search &amp; Filters</h1>
              <button type="button" onClick={resetFilters}>Reset</button>
            </div>

            <div className="filter-block">
              <label htmlFor="listing-search">Search</label>
              <div className="listing-search-input">
                <Search size={16} />
                <input
                  id="listing-search"
                  value={query}
                  onChange={(event) => updateParams({ q: event.target.value })}
                  placeholder="Search anything..."
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => updateParams({ q: "" })}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            <div className="filter-block">
              <h2>Brand</h2>
              <div className="filter-chips">
                {brandOptionsLoading ? (
                  <span className="brand-filter-state">Loading brands…</span>
                ) : brandOptionsError ? (
                  <span className="brand-filter-state" role="alert">
                    Brands could not be loaded.
                  </span>
                ) : brandOptions.length > 0 ? (
                  brandOptions.map((brand) => (
                    <button
                      type="button"
                      key={brand}
                      className={selectedBrands.includes(brand) ? "filter-chip selected" : "filter-chip"}
                      aria-pressed={selectedBrands.includes(brand)}
                      onClick={() => toggleListParam("brand", brand)}
                    >
                      {brand}
                    </button>
                  ))
                ) : (
                  <span className="brand-filter-state">No brands available.</span>
                )}
              </div>
            </div>

            <div className="filter-block">
              <h2>Sort Price</h2>
              <div className="sort-controls">
                <button
                  type="button"
                  className={sort === "price-asc" ? "sort-button selected" : "sort-button"}
                  aria-pressed={sort === "price-asc"}
                  onClick={() => updateParams({ sort: sort === "price-asc" ? "" : "price-asc" })}
                >
                  <span>↥</span> Low to High
                </button>
                <button
                  type="button"
                  className={sort === "price-desc" ? "sort-button selected" : "sort-button"}
                  aria-pressed={sort === "price-desc"}
                  onClick={() => updateParams({ sort: sort === "price-desc" ? "" : "price-desc" })}
                >
                  <span>↧</span> High to Low
                </button>
              </div>
            </div>

            <div className="filter-block">
              <h2>Price Range</h2>
              <div className="price-inputs">
                <label>
                  <span>Min</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={priceDigits}
                    disabled={!priceFilterReady}
                    value={minimumDraft}
                    placeholder="0"
                    onChange={(event) =>
                      updatePriceDraft("minPrice", event.target.value)
                    }
                    onBlur={(event) => setPrice("minPrice", event.target.value)}
                  />
                </label>
                <span className="price-or">OR</span>
                <label>
                  <span>Max</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={priceDigits}
                    disabled={!priceFilterReady}
                    value={maximumDraft}
                    placeholder={
                      priceFilterReady ? String(priceLimit) : "Loading"
                    }
                    onChange={(event) =>
                      updatePriceDraft("maxPrice", event.target.value)
                    }
                    onBlur={(event) => setPrice("maxPrice", event.target.value)}
                  />
                </label>
              </div>
              <div className="range-inputs">
                <input
                  type="range"
                  min="0"
                  max={priceLimit}
                  step="1"
                  value={minimum || 0}
                  aria-label="Minimum price"
                  disabled={!priceFilterReady}
                  onChange={(event) => setPrice("minPrice", event.target.value)}
                />
                <input
                  type="range"
                  min="0"
                  max={priceLimit}
                  step="1"
                  value={maximum || priceLimit}
                  aria-label="Maximum price"
                  disabled={!priceFilterReady}
                  onChange={(event) => setPrice("maxPrice", event.target.value)}
                />
              </div>
              <div className="range-labels">
                <span>{Number(minimum || 0).toLocaleString("en-US")} TND</span>
                <span>{Number(maximum || priceLimit).toLocaleString("en-US")} TND</span>
              </div>
            </div>

            <div className="filter-block">
              <h2>Categories</h2>
              <div className="filter-chips">
                {categoryOptions.map((category) => (
                  <button
                    type="button"
                    key={category}
                    className={selectedCategories.includes(category) ? "filter-chip selected" : "filter-chip"}
                    aria-pressed={selectedCategories.includes(category)}
                    onClick={() => toggleListParam("category", category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            <div className="filter-block">
              <h2>Product status</h2>
              <div className="filter-chips">
                <button
                  type="button"
                  className={newArrivalsOnly ? "filter-chip selected" : "filter-chip"}
                  aria-pressed={newArrivalsOnly}
                  onClick={() =>
                    updateParams({ new: newArrivalsOnly ? "" : "true" })
                  }
                >
                  New arrivals
                </button>
              </div>
            </div>
          </aside>

          <section className="listing-results" aria-live="polite">
            <div className="listing-title-row">
              <div>
                <h1>
                  {query.trim()
                    ? `Results for "${query.trim()}"`
                    : activeCategoryTitle}
                </h1>
                <p>{loading ? "Finding products..." : `${products.length} product${products.length === 1 ? "" : "s"} found`}</p>
              </div>
              <div className="compare-controls">
                <label className="compare-toggle">
                  <span>Compare</span>
                  <input
                    type="checkbox"
                    checked={compareMode}
                    onChange={(event) => setCompareMode(event.target.checked)}
                  />
                  <span className="toggle-track" />
                </label>
              </div>
            </div>

            {hasFilters && (
              <div className="applied-filters">
                <span>Applied filters:</span>
                {query && <button type="button" onClick={() => updateParams({ q: "" })}>“{query}” <X size={12} /></button>}
                {collection === "best-for-you" && (
                  <button type="button" onClick={() => updateParams({ collection: "" })}>
                    Best for you <X size={12} />
                  </button>
                )}
                {selectedBrands.map((brand) => (
                  <button type="button" key={brand} onClick={() => toggleListParam("brand", brand)}>
                    {brand} <X size={12} />
                  </button>
                ))}
                {selectedCategories.map((category) => (
                  <button type="button" key={category} onClick={() => toggleListParam("category", category)}>
                    {category} <X size={12} />
                  </button>
                ))}
                {newArrivalsOnly && <button type="button" onClick={() => updateParams({ new: "" })}>New arrivals <X size={12} /></button>}
                {(minimum || maximum) && (
                  <button type="button" onClick={() => updateParams({ minPrice: "", maxPrice: "" })}>
                    {minimum || 0}–{maximum || priceLimit} TND <X size={12} />
                  </button>
                )}
                {sort && <button type="button" onClick={() => updateParams({ sort: "" })}>{sort === "price-asc" ? "Low to High" : "High to Low"} <X size={12} /></button>}
              </div>
            )}

            {error ? (
              <div className="listing-empty error">
                <strong>We couldn’t load products</strong>
                <p>{error}</p>
                <button type="button" onClick={() => window.location.reload()}>Try again</button>
              </div>
            ) : loading ? (
              <div className="listing-loading" aria-label="Loading products">
                <span />
                <span />
                <span />
              </div>
            ) : products.length === 0 ? (
              <div className="listing-empty">
                <Search size={24} />
                <strong>No products available</strong>
                <p>Search for different text or adjust your filters.</p>
                <button type="button" onClick={resetFilters}>Clear filters</button>
              </div>
            ) : (
              <>
                <div className="listing-product-grid" ref={productGridRef}>
                  {visibleProducts.map((product) => {
                    const wished = wishlist.includes(product.id);
                    const compared = compareIds.includes(product.id);

                    return (
                      <article
                        className={`listing-product-card${compared && compareMode ? " comparison-selected" : ""}`}
                        key={product.id}
                      >
                        <div className="listing-product-image">
                          <img
                            src={product.image}
                            alt={product.title}
                            loading="lazy"
                            onError={(event) => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                          <button
                            type="button"
                            className={`listing-heart${wished ? " selected" : ""}${compareMode ? " compare-mode-heart" : ""}`}
                            aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
                            disabled={Boolean(wishlistActionId)}
                            onClick={() => toggleWishlist(product)}
                          >
                            <Heart size={15} fill={wished ? "currentColor" : "none"} />
                          </button>
                          {compareMode && (
                            <button
                              type="button"
                              className={compared ? "listing-compare selected" : "listing-compare"}
                              aria-label={`${compared ? "Remove" : "Add"} ${product.title} ${compared ? "from" : "to"} comparison`}
                              aria-pressed={compared}
                              onClick={() => toggleCompare(product)}
                            >
                              {compared ? <Check size={14} /> : null}
                            </button>
                          )}
                        </div>
                        <div className="listing-product-info">
                          <span className="listing-brand">{product.brand}</span>
                          <h2>{product.title}</h2>
                          <div className="listing-price">
                            <strong>{product.price.toLocaleString("en-US")} TND</strong>
                            {product.originalPrice > product.price && (
                              <del>{product.originalPrice.toLocaleString("en-US")} TND</del>
                            )}
                          </div>
                          <button
                            type="button"
                            className="listing-view-product"
                            onClick={() => navigate(`/products/${product.id}`)}
                          >
                            View product
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <div ref={loadMoreRef} className="listing-load-sentinel" />
                {visibleCount < products.length && (
                  <p className="listing-load-hint">Scroll to load more products</p>
                )}
              </>
            )}

          </section>
        </div>
        <ShopInfoSections />
      </main>

      {compareMode && compareIds.length > 0 && (
        <section className="comparison-tray" aria-label="Selected products to compare">
          <div className="comparison-tray-inner">
            <div className="comparison-tray-slots">
              {[0, 1].map((slotIndex) => {
                const product = comparisonProducts[slotIndex];
                const productId = compareIds[slotIndex];
                return product ? (
                  <article className="comparison-tray-product" key={product.id}>
                    <img src={product.image} alt="" />
                    <div className="comparison-tray-product-info">
                      <span>{product.brand}</span>
                      <strong>{product.title}</strong>
                      <b>{Number(product.price).toLocaleString("en-US")} TND</b>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${product.title} from comparison`}
                      onClick={() => removeCompareById(product.id)}
                    >
                      <X size={14} />
                    </button>
                  </article>
                ) : productId ? (
                  <article className="comparison-tray-product comparison-tray-unavailable" key={productId}>
                    <span>Unavailable product</span>
                    <button
                      type="button"
                      aria-label="Remove unavailable product from comparison"
                      onClick={() => removeCompareById(productId)}
                    >
                      <X size={14} />
                    </button>
                  </article>
                ) : (
                  <button
                    type="button"
                    className="comparison-tray-empty"
                    key={`comparison-slot-${slotIndex}`}
                    onClick={focusProductGrid}
                  >
                    <ImageIcon size={19} />
                    <span>Add another device</span>
                  </button>
                );
              })}
            </div>
            <div className="comparison-tray-actions">
              <button
                type="button"
                className="comparison-tray-clear"
                onClick={clearComparison}
              >
                Clear
              </button>
              <button
                type="button"
                className="comparison-tray-compare"
                disabled={compareIds.length !== 2}
                onClick={() => navigate("/compare")}
              >
                Compare
              </button>
            </div>
          </div>
        </section>
      )}

      {toast && (
        <NotificationToast
          kind={toastKind}
          message={toast}
          linkLabel={toastAction?.label}
          onAction={() => toastAction && navigate(toastAction.path)}
          onDismiss={() => setToast("")}
        />
      )}
    </div>
  );
}

export default ProductListing;
