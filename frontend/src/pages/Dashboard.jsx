import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  History as HistoryIcon,
  Heart,
  Pause,
  Package,
  Play,
  Search,
  X,
} from "lucide-react";

import CartHeaderButton from "../components/CartHeaderButton";
import ShopInfoSections from "../components/ShopInfoSections";
import NotificationToast from "../components/NotificationToast";
import { getComparisonIds, saveComparisonIds } from "../utils/comparisonStorage";
import "./Dashboard.css";

const API = "http://localhost:5000/api/products";
const CATEGORIES_API = `${API}/categories`;
const CUSTOMER_API = "http://localhost:5000/api";

const heroSlides = [
  {
    eyebrow: "THE NEW GENERATION",
    title: "Meet your next\nbig upgrade",
    copy: "Discover the latest devices and exclusive online offers.",
    action: "Shop smartphones",
    image: "https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=1000&q=85",
    theme: "mint",
  },
  {
    eyebrow: "MORE WAYS TO CONNECT",
    title: "Smart tech for\nevery day",
    copy: "Find the accessories and devices that fit your life.",
    action: "Explore devices",
    image: "https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=1000&q=85",
    theme: "lilac",
  },
  {
    eyebrow: "E-SHOP PICKS",
    title: "Your favorites,\nall in one place",
    copy: "Browse top brands and best-selling products.",
    action: "See best sellers",
    image: "https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?auto=format&fit=crop&w=1000&q=85",
    theme: "peach",
  },
];

const brands = ["Apple", "Huawei", "Samsung", "Xiaomi"];
const filters = ["All", ...brands];

function getRecentSearches() {
  try {
    const saved = window.sessionStorage.getItem("eshop.recent-searches");
    const searches = saved ? JSON.parse(saved) : [];
    return Array.isArray(searches) ? searches.filter((item) => typeof item === "string") : [];
  } catch (error) {
    console.warn("Unable to load recent searches", error);
    return [];
  }
}

function ProductCard({
  product,
  wished,
  wishlistBusy,
  compared,
  onWishlist,
  onCompare,
  onBuy,
}) {
  return (
    <article className="product-card">
      <div className="product-art">
        <img
          src={product.image}
          alt={product.title}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.style.visibility = "hidden";
          }}
        />
        <span className="product-badge">{product.badge}</span>
        <div className="product-tools">
          <button
            type="button"
            className={wished ? "icon-button selected" : "icon-button"}
            aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
            disabled={wishlistBusy}
            onClick={() => onWishlist(product)}
          >
            <Heart size={16} fill={wished ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            className={compared ? "icon-button selected" : "icon-button"}
            aria-label={compared ? "Remove from comparison" : "Add to comparison"}
            onClick={() => onCompare(product)}
          >
            {compared ? <Check size={16} /> : <span className="compare-mark">⇄</span>}
          </button>
        </div>
      </div>
      <div className="product-info">
        <span className="product-brand">{product.brand}</span>
        <h3 title={product.title}>{product.title}</h3>
        <div className="product-rating" aria-label={`${product.rating} out of 5 stars`}>
          <span aria-hidden="true">★</span> {product.rating}
        </div>
        <div className="product-price-row">
          {product.originalPrice > product.price && (
            <del>{product.originalPrice.toLocaleString("en-US")} TND</del>
          )}
          <strong>{product.price.toLocaleString("en-US")} TND</strong>
        </div>
        <button type="button" className="buy-button" onClick={() => onBuy(product)}>
          Buy now
        </button>
      </div>
    </article>
  );
}

function Dashboard() {
  const navigate = useNavigate();
  const searchInputRef = useRef(null);
  const searchWrapRef = useRef(null);
  const phoneRowRef = useRef(null);
  const bestRowRef = useRef(null);

  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);
  const [previousSlide, setPreviousSlide] = useState(null);
  const [isAutoplayPaused, setIsAutoplayPaused] = useState(false);
  const [isHeroHovered, setIsHeroHovered] = useState(false);
  const [isHeroFocused, setIsHeroFocused] = useState(false);
  const [isPageVisible, setIsPageVisible] = useState(() => !document.hidden);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [brandFilter, setBrandFilter] = useState("All");
  const [bestBrandFilter, setBestBrandFilter] = useState("All");
  const [searchText, setSearchText] = useState("");
  const [recentSearches, setRecentSearches] = useState(getRecentSearches);
  const [searchOpen, setSearchOpen] = useState(false);
  const [wishlist, setWishlist] = useState([]);
  const [wishlistActionId, setWishlistActionId] = useState("");
  const [comparison, setComparison] = useState(getComparisonIds);
  const [toast, setToast] = useState("");
  const [toastKind, setToastKind] = useState("success");
  const [toastAction, setToastAction] = useState(null);

  const showToast = useCallback((message, kind = "success", action = null) => {
    setToast(message);
    setToastKind(kind);
    setToastAction(kind === "success" ? action : null);
  }, []);

  const changeSlide = useCallback((nextSlide) => {
    if (nextSlide === activeSlide) return;
    setPreviousSlide(activeSlide);
    setActiveSlide(nextSlide);
  }, [activeSlide]);
  const isControlPaused =
    isAutoplayPaused ||
    isHeroFocused ||
    !isPageVisible ||
    prefersReducedMotion;
  const isRotationPaused = isControlPaused || isHeroHovered;
  const shouldAutoplay = !isRotationPaused;

  useEffect(() => {
    if (!shouldAutoplay) return undefined;
    const timer = window.setTimeout(
      () => changeSlide((activeSlide + 1) % heroSlides.length),
      4000
    );
    return () => window.clearTimeout(timer);
  }, [activeSlide, changeSlide, shouldAutoplay]);

  useEffect(() => {
    if (previousSlide === null) return undefined;
    const timer = window.setTimeout(() => setPreviousSlide(null), 700);
    return () => window.clearTimeout(timer);
  }, [activeSlide, previousSlide]);

  useEffect(() => {
    const handleVisibilityChange = () => setIsPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleMotionChange = (event) => setPrefersReducedMotion(event.matches);
    motionPreference.addEventListener("change", handleMotionChange);
    return () => motionPreference.removeEventListener("change", handleMotionChange);
  }, []);

  useEffect(() => {
    if (!searchOpen) return undefined;

    function handleOutsidePointerDown(event) {
      if (!searchWrapRef.current?.contains(event.target)) {
        setSearchOpen(false);
        searchInputRef.current?.blur();
      }
    }

    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () => document.removeEventListener("pointerdown", handleOutsidePointerDown);
  }, [searchOpen]);

  useEffect(() => {
    let active = true;

    axios
      .get(API)
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The product service returned an invalid response.");
        }
        if (active) setProducts(data);
      })
      .catch((error) => {
        if (active) {
          setProductsError(
            error.response?.data?.message ||
              error.message ||
              "Products could not be loaded. Please try again later."
          );
        }
      })
      .finally(() => {
        if (active) setProductsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    axios
      .get(CATEGORIES_API, { signal: controller.signal })
      .then(({ data }) => {
        if (
          !Array.isArray(data) ||
          data.some(
            (category) =>
              !category ||
              typeof category.label !== "string" ||
              typeof category.filterValue !== "string" ||
              typeof category.image !== "string"
          )
        ) {
          throw new Error("The category service returned an invalid response.");
        }
        setCategories(data);
        setCategoriesError("");
      })
      .catch((error) => {
        if (!axios.isCancel(error)) {
          console.warn(
            "Categories endpoint unavailable; using the product catalog as fallback.",
            error
          );
          setCategories([]);
          setCategoriesError(
            error.response?.data?.message ||
              error.message ||
              "Categories could not be loaded."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCategoriesLoading(false);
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
      .catch((error) => {
        if (!axios.isCancel(error)) {
          showToast(
            error.response?.data?.message || "Your wishlist could not be loaded.",
            "error"
          );
        }
      });

    return () => controller.abort();
  }, [showToast]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const smartphoneProducts = useMemo(
    () =>
      products.filter(
        (product) =>
          product.category === "Smartphones" &&
          (brandFilter === "All" || product.brand === brandFilter)
      ),
    [brandFilter, products]
  );

  const catalogCategories = useMemo(() => {
    const categoriesByLabel = new Map();

    products.forEach((product) => {
      const label =
        typeof product.category === "string" ? product.category.trim() : "";
      if (label && !categoriesByLabel.has(label)) {
        categoriesByLabel.set(label, {
          label,
          filterValue: label,
          image: typeof product.image === "string" ? product.image : "",
        });
      }
    });

    return [...categoriesByLabel.values()];
  }, [products]);
  const displayedCategories =
    categories.length > 0 ? categories : catalogCategories;

  const bestProducts = products
    .filter(
      (product) =>
        product.bestForYou === true &&
        (bestBrandFilter === "All" || product.brand === bestBrandFilter)
    )
    .sort((first, second) => (Number(second.rating) || 0) - (Number(first.rating) || 0))
    .slice(0, 8);
  const availableBrands = useMemo(
    () => [...new Set(products.map((product) => product.brand).filter(Boolean))],
    [products]
  );
  const suggestions = useMemo(() => {
    const search = searchText.trim().toLowerCase();
    if (!search) return [];

    const matchingBrands = availableBrands
      .filter((brand) => brand.toLowerCase().includes(search))
      .map((label) => ({ type: "brand", label }));
    const matchingCategories = displayedCategories
      .filter((category) => category.label.toLowerCase().includes(search))
      .map((category) => ({
        type: "category",
        label: category.label,
        filterValue: category.filterValue,
      }));
    const matchingProducts = products
      .filter((product) => product.title.toLowerCase().includes(search))
      .map((product) => ({
        type: "product",
        label: product.title,
        product,
      }));

    return [...matchingBrands, ...matchingCategories, ...matchingProducts].slice(0, 8);
  }, [availableBrands, displayedCategories, products, searchText]);

  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function scrollCarousel(ref, direction) {
    ref.current?.scrollBy({
      left: direction * Math.max(ref.current.clientWidth * 0.8, 280),
      behavior: "smooth",
    });
  }

  function viewBestForYou() {
    const params = new URLSearchParams({ collection: "best-for-you" });
    if (bestBrandFilter !== "All") params.set("brand", bestBrandFilter);
    navigate(`/products?${params.toString()}`);
  }

  async function toggleWishlist(product) {
    if (wishlistActionId) return;
    const alreadyWished = wishlist.includes(product.id);
    setWishlistActionId(product.id);

    try {
      if (alreadyWished) {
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
    } catch (error) {
      showToast(
        error.response?.data?.message || "Your wishlist could not be updated.",
        "error"
      );
    } finally {
      setWishlistActionId("");
    }
  }

  function toggleComparison(product) {
    const alreadyCompared = comparison.includes(product.id);
    let next;

    if (alreadyCompared) {
      next = comparison.filter((id) => id !== product.id);
    } else if (comparison.length >= 2) {
      showToast("You can compare up to two products at a time", "error");
      return;
    } else {
      next = [...comparison, product.id];
    }

    try {
      saveComparisonIds(next);
      setComparison(next);
      showToast(
        alreadyCompared
          ? "Product removed from comparison"
          : `${product.title} added to comparison`,
        "success",
        {
          label: "View comparison",
          path: "/compare",
        }
      );
    } catch (error) {
      console.error("Unable to save comparison list", error);
      showToast("Unable to update your comparison list", "error");
    }
  }

  function rememberSearch(term) {
    const nextSearches = [
      term,
      ...recentSearches.filter(
        (item) => item.toLowerCase() !== term.toLowerCase()
      ),
    ].slice(0, 6);
    setRecentSearches(nextSearches);
    try {
      window.sessionStorage.setItem(
        "eshop.recent-searches",
        JSON.stringify(nextSearches)
      );
    } catch (error) {
      console.warn("Unable to save recent searches", error);
    }
  }

  function submitSearch(value = searchText, suggestion) {
    const term = value.trim();
    if (!term) return;

    rememberSearch(term);
    setSearchOpen(false);

    if (suggestion?.type === "product") {
      navigate(`/products/${suggestion.product.id}`);
      return;
    }

    if (suggestion?.type === "brand") {
      navigate(`/products?brand=${encodeURIComponent(suggestion.label)}`);
      return;
    }

    if (suggestion?.type === "category") {
      navigate(`/products?category=${encodeURIComponent(suggestion.filterValue)}`);
      return;
    }

    const normalizedTerm = term.toLowerCase();
    const productMatch = products.find(
      (product) => product.title.toLowerCase() === normalizedTerm
    );
    const brandMatch = availableBrands.find(
      (brand) => brand.toLowerCase() === normalizedTerm
    );
    const partialBrandMatches = normalizedTerm.length >= 3
      ? availableBrands.filter((brand) => brand.toLowerCase().startsWith(normalizedTerm))
      : [];
    const categoryMatch = displayedCategories.find(
      (category) => category.label.toLowerCase() === normalizedTerm
    );
    const partialCategoryMatches = normalizedTerm.length >= 3
      ? displayedCategories.filter((category) =>
          category.label.toLowerCase().startsWith(normalizedTerm)
        )
      : [];
    const uniquePartialCategoryFilters = [
      ...new Set(partialCategoryMatches.map((category) => category.filterValue)),
    ];

    if (brandMatch || partialBrandMatches.length === 1) {
      const brand = brandMatch || partialBrandMatches[0];
      navigate(`/products?brand=${encodeURIComponent(brand)}`);
      return;
    }

    if (categoryMatch || uniquePartialCategoryFilters.length === 1) {
      const category = categoryMatch?.filterValue || uniquePartialCategoryFilters[0];
      navigate(`/products?category=${encodeURIComponent(category)}`);
      return;
    }

    const matchingProducts = normalizedTerm.length >= 3
      ? products.filter((product) => product.title.toLowerCase().includes(normalizedTerm))
      : [];
    if (productMatch || matchingProducts.length === 1) {
      navigate(`/products/${(productMatch || matchingProducts[0]).id}`);
      return;
    }

    navigate(`/products?q=${encodeURIComponent(term)}`);
  }

  function removeRecentSearch(value) {
    const nextSearches = recentSearches.filter((item) => item !== value);
    setRecentSearches(nextSearches);
    try {
      window.sessionStorage.setItem(
        "eshop.recent-searches",
        JSON.stringify(nextSearches)
      );
    } catch (error) {
      console.warn("Unable to save recent searches", error);
    }
  }

  function selectCategory(category) {
    navigate(`/products?category=${encodeURIComponent(category.filterValue)}`);
  }

  function shopForFibreBox() {
    navigate("/products?q=Fibre%20Box");
  }

  function closeSearch() {
    setSearchOpen(false);
    searchInputRef.current?.blur();
  }

  const currentSlide = heroSlides[activeSlide];

  return (
    <div className="shop-page">
      <header className="shop-header">
        <div className="top-navigation">
          <div className="top-navigation-inner">
            <div className="audience-tabs">
              <button type="button" className="active">Personal</button>
            </div>
          </div>
        </div>

        <div className="main-navigation">
          <button
            type="button"
            className="shop-logo"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            E-Shop
          </button>

          <div className="header-actions">
            <CartHeaderButton
              className="header-cart"
              wishlistCount={wishlist.length}
              comparisonCount={comparison.length}
            />
          </div>
        </div>
      </header>

      <main>
        <section
          className="hero-banner"
          aria-label="Featured promotion"
          aria-roledescription="carousel"
          onMouseEnter={() => setIsHeroHovered(true)}
          onMouseLeave={() => setIsHeroHovered(false)}
          onFocusCapture={(event) => {
            setIsHeroFocused(
              !event.target.closest(".hero-rotation-toggle")
            );
          }}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setIsHeroFocused(false);
            }
          }}
        >
          {previousSlide === null ? (
            <div className={`hero-background hero-${currentSlide.theme}`} aria-hidden="true" />
          ) : (
            <>
              <div
                className={`hero-background hero-${heroSlides[previousSlide].theme} hero-background-out`}
                aria-hidden="true"
              />
              <div
                key={activeSlide}
                className={`hero-background hero-${currentSlide.theme} hero-background-in`}
                aria-hidden="true"
              />
            </>
          )}
          <div
            className="hero-content"
            key={`hero-content-${activeSlide}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${activeSlide + 1} of ${heroSlides.length}`}
          >
            <span className="hero-eyebrow">{currentSlide.eyebrow}</span>
            <h1>{currentSlide.title.split("\n").map((line) => <span key={line}>{line}</span>)}</h1>
            <p>{currentSlide.copy}</p>
            <button
              type="button"
              className="hero-action"
              onClick={() => scrollToSection("smartphones")}
            >
              {currentSlide.action} <ArrowRight size={15} />
            </button>
          </div>
          <div className="hero-art" key={`hero-art-${activeSlide}`}>
            <span className="hero-orbit hero-orbit-one" />
            <span className="hero-orbit hero-orbit-two" />
            <img src={currentSlide.image} alt="" />
          </div>
          <button
            type="button"
            className="hero-arrow hero-prev"
            aria-label="Previous promotion"
            onClick={() => changeSlide((activeSlide + heroSlides.length - 1) % heroSlides.length)}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            className="hero-arrow hero-next"
            aria-label="Next promotion"
            onClick={() => changeSlide((activeSlide + 1) % heroSlides.length)}
          >
            <ChevronRight size={20} />
          </button>
          <div className="hero-dots" aria-label="Choose promotion">
            {heroSlides.map((slide, index) => (
              <button
                type="button"
                key={slide.eyebrow}
                className={activeSlide === index ? "active" : ""}
                aria-label={`Show promotion ${index + 1}`}
                aria-current={activeSlide === index ? "true" : undefined}
                onClick={() => changeSlide(index)}
              />
            ))}
          </div>
          <button
            type="button"
            className="hero-rotation-toggle"
            aria-label={
              prefersReducedMotion
                ? "Automatic slide rotation is disabled by your motion preference"
                : isControlPaused
                  ? "Resume automatic slide rotation"
                  : "Pause automatic slide rotation"
            }
            aria-pressed={isAutoplayPaused}
            disabled={prefersReducedMotion}
            onClick={() => {
              if (isControlPaused) {
                setIsAutoplayPaused(false);
                setIsHeroHovered(false);
                setIsHeroFocused(false);
              } else {
                setIsAutoplayPaused(true);
              }
            }}
          >
            {isControlPaused ? <Play size={13} /> : <Pause size={13} />}
          </button>
        </section>

        <div className="catalog-content">
          <section className="category-section" id="categories">
            <div className="section-heading category-heading-row">
              <h2>Shop by product <button type="button" onClick={() => navigate("/products")}>View all</button></h2>
              <div className="search-wrap" ref={searchWrapRef}>
                <form
                  className="catalog-search"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitSearch();
                  }}
                >
                  <Search size={17} />
                  <input
                    ref={searchInputRef}
                    value={searchText}
                    placeholder="Search anything..."
                    aria-label="Search products"
                    onFocus={() => setSearchOpen(true)}
                    onChange={(event) => setSearchText(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") closeSearch();
                    }}
                  />
                  {searchText && (
                    <button
                      type="button"
                      className="clear-search"
                      aria-label="Clear search"
                      onClick={() => {
                        setSearchText("");
                        setSearchOpen(true);
                      }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </form>

                {searchOpen && (
                  <div className="search-popover">
                    {!searchText.trim() && recentSearches.length === 0 && (
                      <button
                        type="button"
                        className="close-search"
                        aria-label="Close search suggestions"
                        onClick={closeSearch}
                      >
                        <X size={15} />
                      </button>
                    )}
                    {searchText.trim() ? (
                      suggestions.length > 0 ? (
                        <>
                          <h3>Suggestions</h3>
                          <div className="suggestion-list">
                            {suggestions.map((suggestion) => (
                              <button
                                type="button"
                                className="suggestion-item"
                                key={`${suggestion.type}-${suggestion.label}-${suggestion.product?.id || suggestion.filterValue || ""}`}
                                onClick={() => submitSearch(suggestion.label, suggestion)}
                              >
                                {suggestion.type === "product" ? (
                                  <img src={suggestion.product.image} alt="" />
                                ) : (
                                  <span
                                    className={`suggestion-type-icon suggestion-type-${suggestion.type}`}
                                    aria-hidden="true"
                                  >
                                    {suggestion.type === "brand" ? "BR" : "CAT"}
                                  </span>
                                )}
                                <span>
                                  <strong>{suggestion.label}</strong>
                                  <small>
                                    {suggestion.type === "product"
                                      ? `${suggestion.product.brand} · ${suggestion.product.category}`
                                      : suggestion.type === "brand" ? "Brand" : "Category"}
                                  </small>
                                </span>
                                <ArrowRight size={15} />
                              </button>
                            ))}
                          </div>
                        </>
                      ) : (
                        <div className="search-empty">
                          <span className="search-empty-icon"><Search size={17} /></span>
                          <strong>No matching suggestions found</strong>
                          <small>Try another product, brand, or category.</small>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchText("");
                              setSearchOpen(false);
                            }}
                          >
                            Continue shopping
                          </button>
                        </div>
                      )
                    ) : recentSearches.length > 0 ? (
                      <>
                        <h3>Recent search</h3>
                        <div className="recent-list">
                          {recentSearches.map((item) => (
                            <div className="recent-item" key={item}>
                              <button type="button" onClick={() => submitSearch(item)}>
                                <HistoryIcon />
                                {item}
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove ${item} from recent searches`}
                                onClick={() => removeRecentSearch(item)}
                              >
                                <X size={15} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className="search-empty no-recent">
                        <span className="search-empty-icon"><Search size={17} /></span>
                        <strong>No recent searches found</strong>
                        <small>Start typing to find what you’re looking for.</small>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {displayedCategories.length > 0 ? (
              <div className="category-row">
                {displayedCategories.map((category) => (
                  <button
                    type="button"
                    className="category-item"
                    key={category.filterValue}
                    onClick={() => selectCategory(category)}
                  >
                    <span className="category-image">
                      <img
                        src={category.image}
                        alt=""
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.style.visibility = "hidden";
                        }}
                      />
                      <Package className="category-fallback" size={27} />
                    </span>
                    <span>{category.label}</span>
                  </button>
                ))}
              </div>
            ) : categoriesLoading || productsLoading ? (
              <div className="catalog-message">Loading categories…</div>
            ) : categoriesError || productsError ? (
              <div className="catalog-message error-message" role="alert">
                {categoriesError || productsError}
              </div>
            ) : (
              <div className="catalog-message">
                No product categories are available.
              </div>
            )}
          </section>

          <section className="product-section" id="smartphones">
            <div className="section-heading product-heading-row">
              <h2>Smartphones 5G <button type="button" onClick={() => navigate("/products?category=Telephones")}>View all</button></h2>
              <div className="filter-row" aria-label="Filter smartphones by brand">
                {filters.map((brand) => (
                  <button
                    type="button"
                    key={brand}
                    className={brandFilter === brand ? "filter-pill active" : "filter-pill"}
                    onClick={() => setBrandFilter(brand)}
                  >
                    {brand}
                  </button>
                ))}
              </div>
            </div>

            {productsError ? (
              <div className="catalog-message error-message">{productsError}</div>
            ) : productsLoading ? (
              <div className="catalog-message">Loading products…</div>
            ) : smartphoneProducts.length === 0 ? (
              <div className="catalog-message">No products found. Try another brand or search.</div>
            ) : (
              <>
                <div className="carousel-shell">
                  <div className="product-row" ref={phoneRowRef}>
                    {smartphoneProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        wished={wishlist.includes(product.id)}
                        wishlistBusy={Boolean(wishlistActionId)}
                        compared={comparison.includes(product.id)}
                        onWishlist={toggleWishlist}
                        onCompare={toggleComparison}
                        onBuy={(product) => navigate(`/products/${product.id}`)}
                      />
                    ))}
                  </div>
                  <button type="button" className="carousel-arrow left" aria-label="Scroll products left" onClick={() => scrollCarousel(phoneRowRef, -1)}>
                    <ChevronLeft size={17} />
                  </button>
                  <button type="button" className="carousel-arrow right" aria-label="Scroll products right" onClick={() => scrollCarousel(phoneRowRef, 1)}>
                    <ChevronRight size={17} />
                  </button>
                </div>
              </>
            )}
          </section>

          <section className="box-promo" aria-label="Fibre Box offer">
            <div className="box-promo-copy">
              <h2>Choose your Box !</h2>
              <p>The suitable fixed Internet solution for you.</p>
              <button type="button" onClick={shopForFibreBox}>Discover</button>
            </div>
            <div className="box-promo-art" aria-hidden="true">
              <img src="https://images.unsplash.com/photo-1606904825846-647eb07f5be2?auto=format&fit=crop&w=320&q=85" alt="" />
              <img src="https://images.unsplash.com/photo-1606904825846-647eb07f5be2?auto=format&fit=crop&w=320&q=85" alt="" />
              <img src="https://images.unsplash.com/photo-1606904825846-647eb07f5be2?auto=format&fit=crop&w=320&q=85" alt="" />
            </div>
          </section>

          <section className="brand-section">
            <div className="section-heading">
              <h2>Shop by brand</h2>
            </div>
            <div className="brand-row">
              {brands.map((brand) => (
                <button
                  type="button"
                  key={brand}
                  className={brandFilter === brand ? "brand-tile active" : "brand-tile"}
                  onClick={() => {
                    navigate(`/products?brand=${encodeURIComponent(brand)}`);
                  }}
                >
                  <span className={`brand-emblem ${brand.toLowerCase()}`}>{brand[0]}</span>
                  <strong>{brand}</strong>
                </button>
              ))}
            </div>
          </section>

          <section className="product-section best-section" id="best-for-you">
            <div className="section-heading product-heading-row">
              <h2>The best for you <button type="button" onClick={viewBestForYou}>View all</button></h2>
              <div className="filter-row">
                {filters.map((brand) => (
                  <button
                    type="button"
                    key={brand}
                    className={(bestBrandFilter === brand ? "filter-pill active" : "filter-pill")}
                    onClick={() => setBestBrandFilter(brand)}
                  >
                    {brand}
                  </button>
                ))}
              </div>
            </div>
            {productsError ? (
              <div className="catalog-message error-message">{productsError}</div>
            ) : productsLoading ? (
              <div className="catalog-message">Loading products…</div>
            ) : bestProducts.length === 0 ? (
              <div className="catalog-message">No products available for this search.</div>
            ) : (
              <div className="carousel-shell">
                <div className="product-row" ref={bestRowRef}>
                  {bestProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      wished={wishlist.includes(product.id)}
                      wishlistBusy={Boolean(wishlistActionId)}
                      compared={comparison.includes(product.id)}
                      onWishlist={toggleWishlist}
                      onCompare={toggleComparison}
                      onBuy={(product) => navigate(`/products/${product.id}`)}
                    />
                  ))}
                </div>
                <button type="button" className="carousel-arrow left" aria-label="Scroll products left" onClick={() => scrollCarousel(bestRowRef, -1)}>
                  <ChevronLeft size={17} />
                </button>
                <button type="button" className="carousel-arrow right" aria-label="Scroll products right" onClick={() => scrollCarousel(bestRowRef, 1)}>
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
          </section>

          <ShopInfoSections />
        </div>
      </main>

      <footer className="shop-footer">
        <span className="shop-logo footer-logo">E-Shop</span>
        <span>© 2026 E-Shop Tunisia. All rights reserved.</span>
      </footer>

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

export default Dashboard;
