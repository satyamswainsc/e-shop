import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, UserRound } from "lucide-react";

import { getComparisonIds } from "../utils/comparisonStorage";
import "./AccountMenu.css";

const CLOSE_DELAY = 800;

export default function AccountMenu({
  wishlistCount,
  comparisonCount,
}) {
  const navigate = useNavigate();
  const wrapperRef = useRef(null);
  const closeTimerRef = useRef(null);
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

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handlePointerDown(event) {
      if (!wrapperRef.current?.contains(event.target)) {
        closeMenu();
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        closeMenu();
      }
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
      className={`account-menu-wrap${isOpen ? " account-menu-open" : ""}`}
      onMouseEnter={() => {
        clearCloseTimer();
        setIsOpen(true);
      }}
      onMouseLeave={scheduleClose}
      onFocus={() => {
        clearCloseTimer();
        setIsOpen(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          scheduleClose();
        }
      }}
    >
      <button
        type="button"
        className="account-trigger"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
      >
        <UserRound size={17} />
        <span>My Account</span>
        <ChevronDown size={12} />
      </button>
      {isOpen && (
        <div className="account-dropdown" role="menu">
          <button type="button" role="menuitem" onClick={() => {
            closeMenu();
            navigate("/cart");
          }}>
            My Cart
          </button>
          <button type="button" role="menuitem" onClick={() => {
            closeMenu();
            navigate("/wishlist");
          }}>
            My Wishlist
            {wishlistCount > 0 && <span className="menu-count">{wishlistCount}</span>}
          </button>
          <button type="button" role="menuitem" onClick={() => {
            closeMenu();
            navigate("/compare");
          }}>
            Comparison List
            {resolvedComparisonCount > 0 && (
              <span className="menu-count">{resolvedComparisonCount}</span>
            )}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              closeMenu();
              navigate("/orders");
            }}
          >
            My Orders
          </button>
          <button
            type="button"
            role="menuitem"
            className="logout-item"
            onClick={logout}
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      )}
    </div>
  );
}
