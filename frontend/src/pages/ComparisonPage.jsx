import { Fragment, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Image as ImageIcon } from "lucide-react";

import CartHeaderButton from "../components/CartHeaderButton";
import ShopInfoSections from "../components/ShopInfoSections";
import NotificationToast from "../components/NotificationToast";
import { getComparisonIds, saveComparisonIds } from "../utils/comparisonStorage";
import "./ComparisonPage.css";

const API = "http://localhost:5000/api/products";
const baseSpecificationRows = [
  "Description",
  "Brand",
  "Category",
  "Price",
  "Rating",
  "Offer",
];

function getSpecification(product, label) {
  if (!product) return "-";
  if (label === "Description") return product.description || "-";
  if (label === "Brand" || label === "Category") return product[label.toLowerCase()] || "-";
  if (label === "Price") {
    return `${Number(product.price).toLocaleString("en-US")} TND`;
  }
  if (label === "Rating") return product.rating ? `${product.rating} / 5` : "-";
  if (label === "Offer") return product.badge || "-";

  const specifications = product.specifications || {};
  const camelCaseLabel =
    label.charAt(0).toLowerCase() +
    label.slice(1).replace(/\s+([a-z])/g, (_, letter) => letter.toUpperCase());
  const value = specifications[label] ?? specifications[camelCaseLabel];

  if (value === undefined || value === null || value === "") return "-";
  if (Array.isArray(value)) return value.join(", ");
  return typeof value === "object" ? "-" : String(value);
}

function ComparisonPage() {
  const navigate = useNavigate();
  const [comparisonIds, setComparisonIds] = useState(getComparisonIds);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    axios
      .get(API, { signal: controller.signal })
      .then(({ data }) => {
        if (!Array.isArray(data)) {
          throw new Error("The product service returned an invalid response.");
        }

        if (!active) return;

        setProducts(data);
        const savedIds = getComparisonIds();
        const productIds = new Set(data.map((product) => product.id));
        const validIds = savedIds.filter((id) => productIds.has(id));
        setComparisonIds(validIds);

        if (validIds.length !== savedIds.length) {
          try {
            saveComparisonIds(validIds);
          } catch (storageError) {
            console.warn("Unable to remove unavailable products from comparison", storageError);
          }
        }
      })
      .catch((requestError) => {
        if (active && !axios.isCancel(requestError)) {
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Products could not be loaded. Please try again."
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
  }, [retryCount]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const comparedProducts = comparisonIds
    .map((id) => products.find((product) => product.id === id))
    .filter(Boolean);
  const specificationRows = [
    ...baseSpecificationRows,
    ...Array.from(new Set(
      comparedProducts.flatMap((product) =>
        Object.keys(product.specifications || {})
      )
    )).filter((label) => !baseSpecificationRows.includes(label)),
  ];

  function removeProduct(product) {
    const nextIds = comparisonIds.filter((id) => id !== product.id);

    try {
      saveComparisonIds(nextIds);
      setComparisonIds(nextIds);
      setToast({
        kind: "success",
        message: `${product.title} removed from comparison.`,
        linkLabel: "Browse products",
        linkTo: "/products",
      });
    } catch (storageError) {
      console.error("Unable to update comparison list", storageError);
      setToast({
        kind: "error",
        message: "Unable to update your comparison list.",
      });
    }
  }

  function retryLoading() {
    setError("");
    setLoading(true);
    setRetryCount((count) => count + 1);
  }

  function viewProduct(product) {
    navigate(`/products/${product.id}`);
  }

  function addProducts() {
    navigate("/products");
  }

  return (
    <div className="comparison-page">
      <header className="comparison-header">
        <div className="comparison-topline">
          <div className="comparison-header-inner">
            <span>Personal</span>
          </div>
        </div>
        <div className="comparison-header-inner comparison-mainline">
          <button type="button" className="comparison-logo" onClick={() => navigate("/dashboard")}>
            E-Shop
          </button>
          <div className="comparison-header-actions">
            <CartHeaderButton className="comparison-header-cart" />
          </div>
        </div>
      </header>

      <main className="comparison-layout">
        <nav className="comparison-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={() => navigate("/dashboard")}>Homepage</button>
          <span>›</span>
          <button type="button" onClick={() => navigate("/products")}>Exclusive Devices</button>
          <span>›</span>
          <span>Compare</span>
        </nav>

        {loading ? (
          <div className="comparison-status" role="status">Loading comparison list…</div>
        ) : error ? (
          <div className="comparison-status comparison-error" role="alert">
            <strong>We couldn’t load your comparison list</strong>
            <p>{error}</p>
            <button type="button" onClick={retryLoading}>Try again</button>
          </div>
        ) : (
          comparedProducts.length === 0 ? (
            <section
              className="comparison-table comparison-table-empty"
              aria-label="Empty product comparison"
            >
              {[0, 1].map((slotIndex) => (
                <article
                  className="comparison-product-card comparison-product-empty"
                  key={`empty-slot-${slotIndex}`}
                >
                  <div className="comparison-empty-slot">
                    <ImageIcon size={16} />
                    <span>Add a device to compare</span>
                    <span className="comparison-empty-divider" aria-hidden="true" />
                    <button
                      type="button"
                      className="comparison-empty-view-button"
                      onClick={addProducts}
                    >
                      View product
                    </button>
                  </div>
                </article>
              ))}
            </section>
          ) : (
            <section className="comparison-table" aria-label="Product comparison">
              <div className="comparison-spec-heading">Specification</div>

              {[0, 1].map((slotIndex) => {
                const product = comparedProducts[slotIndex];

                return (
                  <article
                    className={product ? "comparison-product-card" : "comparison-product-card comparison-product-empty"}
                    key={product?.id || `empty-slot-${slotIndex}`}
                  >
                    {product ? (
                      <>
                        <div className="comparison-product-image">
                          <img
                            src={product.image}
                            alt={product.title}
                            onError={(event) => {
                              event.currentTarget.style.visibility = "hidden";
                            }}
                          />
                        </div>
                        <span className="comparison-product-brand">{product.brand}</span>
                        <h2>{product.title}</h2>
                        <strong className="comparison-price">
                          {Number(product.price).toLocaleString("en-US")} TND
                        </strong>
                        {product.originalPrice > product.price && (
                          <del>{Number(product.originalPrice).toLocaleString("en-US")} TND</del>
                        )}
                        <button
                          type="button"
                          className="comparison-view-button"
                          onClick={() => viewProduct(product)}
                        >
                          View product
                        </button>
                        <button
                          type="button"
                          className="comparison-remove-button"
                          onClick={() => removeProduct(product)}
                        >
                          Remove
                        </button>
                      </>
                    ) : (
                      <div className="comparison-empty-slot">
                        <ImageIcon size={16} />
                        <span>Add a device to compare</span>
                        <span className="comparison-empty-divider" aria-hidden="true" />
                        <button
                          type="button"
                          className="comparison-empty-view-button"
                          onClick={addProducts}
                        >
                          View product
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}

              {specificationRows.map((label) => (
                <Fragment key={label}>
                  <div className="comparison-spec-label">{label}</div>
                  {[0, 1].map((slotIndex) => (
                    <div
                      className="comparison-spec-value"
                      key={`${label}-${comparedProducts[slotIndex]?.id || `empty-${slotIndex}`}`}
                    >
                      {getSpecification(comparedProducts[slotIndex], label)}
                    </div>
                  ))}
                </Fragment>
              ))}
            </section>
          )
        )}

        <ShopInfoSections />
      </main>

      <footer className="comparison-footer">
        <span className="comparison-logo">E-Shop</span>
        <span>© 2026 E-Shop Tunisia. All rights reserved.</span>
      </footer>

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

export default ComparisonPage;
