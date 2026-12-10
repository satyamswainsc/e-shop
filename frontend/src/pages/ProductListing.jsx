import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  Check,
  ChevronDown,
  Heart,
  Search,
  ShoppingCart,
  UserRound,
  X,
} from "lucide-react";

import ShopInfoSections from "../components/ShopInfoSections";
import { getComparisonIds, saveComparisonIds } from "../utils/comparisonStorage";
import "./ProductListing.css";

const API = "http://localhost:5000/api/products";
const PRICE_LIMIT = 5000;
const brandOptions = [
  "Apple",
  "E-Shop",
  "Huawei",
  "Motorola",
  "OnePlus",
  "Samsung",
  "Sony",
  "Xiaomi",
];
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
  const selectedBrands = getValues(searchParams, "brand");
  const selectedCategories = getValues(searchParams, "category");
  const minimum = searchParams.get("minPrice") || "";
  const maximum = searchParams.get("maxPrice") || "";
  const sort = searchParams.get("sort") || "";
  const newArrivalsOnly = searchParams.get("new") === "true";

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [visibleCount, setVisibleCount] = useState(12);
  const [wishlist, setWishlist] = useState([]);
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState(getComparisonIds);
  const [toast, setToast] = useState("");
  const loadMoreRef = useRef(null);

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
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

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

  const activeCategoryTitle =
    selectedCategories.length === 1
      ? categoryTitles[selectedCategories[0]] || selectedCategories[0]
      : selectedCategories.length > 1
        ? "Exclusive Devices"
        : "Exclusive Devices";

  const visibleProducts = useMemo(
    () => products.slice(0, visibleCount),
    [products, visibleCount]
  );

  function updateParams(updates) {
    const next = new URLSearchParams(searchParams);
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
    const minValue = param === "minPrice" ? value : minimum;
    const maxValue = param === "maxPrice" ? value : maximum;
    const nextMin = minValue === "" ? "" : Number(minValue);
    const nextMax = maxValue === "" ? "" : Number(maxValue);

    if (
      nextMin !== "" &&
      nextMax !== "" &&
      Number.isFinite(nextMin) &&
      Number.isFinite(nextMax) &&
      nextMin > nextMax
    ) {
      if (param === "minPrice") {
        updateParams({ minPrice: String(nextMin), maxPrice: String(nextMin) });
      } else {
        updateParams({ minPrice: String(nextMax), maxPrice: String(nextMax) });
      }
      return;
    }

    updateParams({ [param]: value });
  }

  function resetFilters() {
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  function toggleWishlist(product) {
    const alreadySaved = wishlist.includes(product.id);
    setWishlist((current) =>
      alreadySaved
        ? current.filter((id) => id !== product.id)
        : [...current, product.id]
    );
    setToast(
      alreadySaved
        ? `${product.title} removed from your wishlist`
        : `${product.title} added to your wishlist`
    );
  }

  function toggleCompare(product) {
    const alreadySelected = compareIds.includes(product.id);
    let next;

    if (alreadySelected) {
      next = compareIds.filter((id) => id !== product.id);
    } else if (compareIds.length < 2) {
      next = [...compareIds, product.id];
    } else {
      setToast("Choose up to two products to compare");
      return;
    }

    try {
      saveComparisonIds(next);
      setCompareIds(next);
    } catch (error) {
      console.error("Unable to save comparison list", error);
      setToast("Unable to update your comparison list");
    }
  }

  const hasFilters =
    Boolean(query) ||
    selectedBrands.length > 0 ||
    selectedCategories.length > 0 ||
    Boolean(minimum) ||
    Boolean(maximum) ||
    Boolean(sort) ||
    newArrivalsOnly;

  return (
    <div className="listing-page">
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
            <button
              type="button"
              onClick={() => setToast("My Account options are available from the dashboard")}
            >
              <UserRound size={16} /> <span>My Account</span> <ChevronDown size={12} />
            </button>
            <button
              type="button"
              aria-label="My cart"
              onClick={() => setToast("Your cart is coming soon")}
            >
              <ShoppingCart size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="listing-layout">
        <div className="listing-breadcrumb">
          <button type="button" onClick={() => navigate("/dashboard")}>Homepage</button>
          <span>›</span>
          <span>Exclusive Devices</span>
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
                {brandOptions.map((brand) => (
                  <button
                    type="button"
                    key={brand}
                    className={selectedBrands.includes(brand) ? "filter-chip selected" : "filter-chip"}
                    aria-pressed={selectedBrands.includes(brand)}
                    onClick={() => toggleListParam("brand", brand)}
                  >
                    {brand}
                  </button>
                ))}
                <button
                  type="button"
                  className={newArrivalsOnly ? "filter-chip selected" : "filter-chip"}
                  aria-pressed={newArrivalsOnly}
                  onClick={() => updateParams({ new: newArrivalsOnly ? "" : "true" })}
                >
                  New arrivals
                </button>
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
                    type="number"
                    min="0"
                    max={maximum || PRICE_LIMIT}
                    value={minimum}
                    placeholder="0"
                    onChange={(event) => setPrice("minPrice", event.target.value)}
                  />
                </label>
                <span className="price-or">OR</span>
                <label>
                  <span>Max</span>
                  <input
                    type="number"
                    min={minimum || 0}
                    max={PRICE_LIMIT}
                    value={maximum}
                    placeholder={PRICE_LIMIT}
                    onChange={(event) => setPrice("maxPrice", event.target.value)}
                  />
                </label>
              </div>
              <div className="range-inputs">
                <input
                  type="range"
                  min="0"
                  max={maximum || PRICE_LIMIT}
                  step="50"
                  value={minimum || 0}
                  aria-label="Minimum price"
                  onChange={(event) => setPrice("minPrice", event.target.value)}
                />
                <input
                  type="range"
                  min={minimum || 0}
                  max={PRICE_LIMIT}
                  step="50"
                  value={maximum || PRICE_LIMIT}
                  aria-label="Maximum price"
                  onChange={(event) => setPrice("maxPrice", event.target.value)}
                />
              </div>
              <div className="range-labels">
                <span>{Number(minimum || 0).toLocaleString("en-US")} TND</span>
                <span>{Number(maximum || PRICE_LIMIT).toLocaleString("en-US")} TND</span>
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
          </aside>

          <section className="listing-results" aria-live="polite">
            <div className="listing-title-row">
              <div>
                <h1>{query && selectedCategories.length === 0 ? "Search Results" : activeCategoryTitle}</h1>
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
                {compareMode && (
                  <button
                    type="button"
                    className="compare-action"
                    disabled={compareIds.length !== 2}
                    onClick={() => navigate("/compare")}
                  >
                    Compare ({compareIds.length})
                  </button>
                )}
              </div>
            </div>

            {hasFilters && (
              <div className="applied-filters">
                <span>Applied filters:</span>
                {query && <button type="button" onClick={() => updateParams({ q: "" })}>“{query}” <X size={12} /></button>}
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
                    {minimum || 0}–{maximum || PRICE_LIMIT} TND <X size={12} />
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
                <strong>No products found</strong>
                <p>Try a different search or reset your filters.</p>
                <button type="button" onClick={resetFilters}>Clear filters</button>
              </div>
            ) : (
              <>
                <div className="listing-product-grid">
                  {visibleProducts.map((product) => {
                    const wished = wishlist.includes(product.id);
                    const compared = compareIds.includes(product.id);

                    return (
                      <article className="listing-product-card" key={product.id}>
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
                            className={wished ? "listing-heart selected" : "listing-heart"}
                            aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
                            onClick={() => toggleWishlist(product)}
                          >
                            <Heart size={15} fill={wished ? "currentColor" : "none"} />
                          </button>
                          {compareMode && (
                            <button
                              type="button"
                              className={compared ? "listing-compare selected" : "listing-compare"}
                              aria-label={compared ? "Remove from comparison" : "Add to comparison"}
                              onClick={() => toggleCompare(product)}
                            >
                              {compared ? <Check size={14} /> : "Compare"}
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

      {toast && (
        <div className="listing-toast" role="status">
          <span>{toast}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast("")}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default ProductListing;
