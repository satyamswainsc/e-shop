import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { ChevronDown, LogOut, ShoppingCart } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { CART_UPDATED_EVENT } from "../utils/cartEvents";
import { getComparisonIds } from "../utils/comparisonStorage";
import "./CartHeaderButton.css";

const API = "http://localhost:5000/api/cart";
const CLOSE_DELAY = 800;

function getItemCount(cart) {
  if (!Array.isArray(cart?.items)) {
    throw new Error("The cart service returned an invalid response.");
  }
  return cart.items.reduce(
    (total, item) => total + (Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 0),
    0
  );
}

export default function CartHeaderButton({
  className = "",
  current = false,
  wishlistCount,
  comparisonCount,
}) {
  const navigate = useNavigate();
  const wrapperRef = useRef(null);
  const closeTimerRef = useRef(null);
  const [itemCount, setItemCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const resolvedComparisonCount = comparisonCount ?? getComparisonIds().length;

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
      closeTimerRef.current = null;
    }, CLOSE_DELAY);
  }, [clearCloseTimer]);

  const closeMenu = useCallback(() => {
    clearCloseTimer();
    setIsOpen(false);
  }, [clearCloseTimer]);

  const logout = useCallback(() => {
    closeMenu();
    localStorage.removeItem("token");
    navigate("/login", { replace: true });
  }, [closeMenu, navigate]);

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

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handlePointerDown(event) {
      if (!wrapperRef.current?.contains(event.target)) {
        closeMenu();
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") closeMenu();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeMenu, isOpen]);

  return (
    <div
      ref={wrapperRef}
      className={`cart-menu-wrap${isOpen ? " cart-menu-open" : ""} ${className}`.trim()}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") {
          clearCloseTimer();
          setIsOpen(true);
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "touch") scheduleClose();
      }}
      onFocus={() => {
        clearCloseTimer();
        setIsOpen(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) scheduleClose();
      }}
    >
      <div className="cart-menu-controls">
        <button
          type="button"
          className="cart-icon-button"
          aria-label={`My cart${itemCount ? `, ${itemCount} ${itemCount === 1 ? "item" : "items"}` : ""}`}
          aria-current={current ? "page" : undefined}
          onClick={() => navigate("/cart")}
        >
          <span className="cart-icon-wrap">
            <ShoppingCart size={18} />
            {itemCount > 0 && (
              <span className="cart-icon-count" aria-hidden="true">
                {itemCount}
              </span>
            )}
          </span>
          <span className="cart-menu-label">My Cart</span>
        </button>
        <button
          type="button"
          className="cart-menu-toggle"
          aria-label="Open cart menu"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(true)}
        >
          <ChevronDown size={12} aria-hidden="true" />
        </button>
      </div>
      {isOpen && (
        <div className="cart-dropdown" role="menu">
          <button type="button" role="menuitem" onClick={() => {
            closeMenu();
            navigate("/wishlist");
          }}>
            My Wishlist
            {wishlistCount > 0 && <span className="cart-menu-count">{wishlistCount}</span>}
          </button>
          <button type="button" role="menuitem" onClick={() => {
            closeMenu();
            navigate("/compare");
          }}>
            Comparison List
            {resolvedComparisonCount > 0 && (
              <span className="cart-menu-count">{resolvedComparisonCount}</span>
            )}
          </button>
          <button type="button" role="menuitem" onClick={() => {
            closeMenu();
            navigate("/orders");
          }}>
            My Orders
          </button>
          <button
            type="button"
            role="menuitem"
            className="cart-menu-logout"
            onClick={logout}
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      )}
    </div>
  );
}
