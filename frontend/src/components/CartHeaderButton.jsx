import { useEffect, useState } from "react";
import axios from "axios";
import { ShoppingCart } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { CART_UPDATED_EVENT } from "../utils/cartEvents";
import "./CartHeaderButton.css";

const API = "http://localhost:5000/api/cart";

function getItemCount(cart) {
  if (!Array.isArray(cart?.items)) {
    throw new Error("The cart service returned an invalid response.");
  }
  return cart.items.reduce(
    (total, item) => total + (Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 0),
    0
  );
}

export default function CartHeaderButton({ className = "", current = false }) {
  const navigate = useNavigate();
  const [itemCount, setItemCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function refreshCount() {
      try {
        const { data } = await axios.get(API, {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
          },
          signal: controller.signal,
        });
        const count = getItemCount(data);
        if (active) setItemCount(count);
      } catch (error) {
        if (active && !axios.isCancel(error)) {
          console.error("Cart badge could not be updated:", error);
        }
      }
    }

    function handleCartUpdated(event) {
      if (Array.isArray(event.detail?.items)) {
        try {
          setItemCount(getItemCount(event.detail));
        } catch (error) {
          console.error("Cart badge could not be updated:", error);
        }
      } else {
        refreshCount();
      }
    }

    window.addEventListener(CART_UPDATED_EVENT, handleCartUpdated);
    refreshCount();

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener(CART_UPDATED_EVENT, handleCartUpdated);
    };
  }, []);

  return (
    <button
      type="button"
      className={`cart-icon-button ${className}`.trim()}
      aria-label={`My cart${itemCount ? `, ${itemCount} ${itemCount === 1 ? "item" : "items"}` : ""}`}
      aria-current={current ? "page" : undefined}
      onClick={() => navigate("/cart")}
    >
      <ShoppingCart size={18} />
      {itemCount > 0 && (
        <span className="cart-icon-count" aria-hidden="true">
          {itemCount}
        </span>
      )}
    </button>
  );
}
