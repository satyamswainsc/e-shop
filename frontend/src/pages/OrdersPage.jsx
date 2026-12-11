import { useEffect, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  ChevronRight,
  PackageOpen,
  ShoppingBag,
  ShoppingCart,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import AccountMenu from "../components/AccountMenu";
import "./OrdersPage.css";

const API = "http://localhost:5000/api";

function authConfig(signal) {
  return {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
    },
    signal,
  };
}

function formatCurrency(value) {
  return `${(Number(value) || 0).toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(Number(value)) ? 0 : 2,
    maximumFractionDigits: 2,
  })} TND`;
}

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || error.message || fallback;
}

function OrdersHeader({ navigate }) {
  return (
    <header className="orders-header">
      <div className="orders-topline">
        <div className="orders-header-inner"><span>Personal</span></div>
      </div>
      <div className="orders-header-inner orders-mainline">
        <button type="button" className="orders-logo" onClick={() => navigate("/dashboard")}>
          E-Shop
        </button>
        <div className="orders-header-actions">
          <AccountMenu />
          <button type="button" aria-label="My cart" onClick={() => navigate("/cart")}>
            <ShoppingCart size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}

export default function OrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    axios
      .get(`${API}/orders`, authConfig(controller.signal))
      .then(({ data }) => {
        if (!data || !Array.isArray(data.items)) {
          throw new Error("The orders service returned an invalid response.");
        }
        setOrders(data.items);
        setError("");
      })
      .catch((requestError) => {
        if (!axios.isCancel(requestError)) {
          setOrders([]);
          setError(getErrorMessage(requestError, "Your orders could not be loaded."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [retryCount]);

  function retry() {
    setLoading(true);
    setError("");
    setRetryCount((count) => count + 1);
  }

  return (
    <div className="orders-page">
      <OrdersHeader navigate={navigate} />
      <main className="orders-layout">
        <nav className="orders-breadcrumb" aria-label="Breadcrumb">
          <button type="button" onClick={() => navigate("/dashboard")}>Homepage</button>
          <ChevronRight size={13} />
          <span>My Orders</span>
        </nav>
        <div className="orders-page-heading">
          <div>
            <h1>My Orders</h1>
            <p>Track your recent E-Shop purchases.</p>
          </div>
          {!loading && !error && orders.length > 0 && (
            <span>{orders.length} order{orders.length === 1 ? "" : "s"}</span>
          )}
        </div>

        {loading ? (
          <div className="orders-state" role="status">Loading your orders…</div>
        ) : error ? (
          <section className="orders-empty orders-error" role="alert">
            <span><AlertCircle size={23} /></span>
            <h2>We couldn’t load your orders</h2>
            <p>{error}</p>
            <button type="button" onClick={retry}>Try again</button>
          </section>
        ) : orders.length === 0 ? (
          <section className="orders-empty">
            <span><PackageOpen size={24} /></span>
            <h2>No orders yet</h2>
            <p>Your successfully purchased products will appear here.</p>
            <button type="button" onClick={() => navigate("/products")}>
              <ShoppingBag size={15} /> Start shopping
            </button>
          </section>
        ) : (
          <div className="orders-list">
            {orders.map((order) => (
              <article className="orders-card" key={order.id || order.orderNumber}>
                <header className="orders-card-header">
                  <div>
                    <span>Order number</span>
                    <strong>{order.orderNumber}</strong>
                  </div>
                  <span className={`orders-status orders-status-${order.status.toLowerCase().replace(/\s+/g, "-")}`}>
                    {order.status}
                  </span>
                </header>
                <div className="orders-card-meta">
                  <span>
                    Placed{" "}
                    {new Date(order.createdAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <span>{order.deliveryMethod === "pickup" ? "Pick up" : "Home delivery"}</span>
                  <strong>{formatCurrency(order.total)}</strong>
                </div>
                <div className="orders-card-items">
                  {order.items.map((item) => (
                    <div className="orders-item" key={`${order.orderNumber}-${item.productId}`}>
                      <img src={item.image} alt="" />
                      <div>
                        <span>{item.brand}</span>
                        <strong>{item.title}</strong>
                        <small>Quantity: {item.quantity}</small>
                      </div>
                      <b>{formatCurrency(item.price * item.quantity)}</b>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
