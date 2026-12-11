import { Check, Info, X } from "lucide-react";

import "./NotificationToast.css";

export default function NotificationToast({
  kind = "success",
  message,
  linkLabel,
  onAction,
  onDismiss,
  className = "",
}) {
  const isError = kind === "error";
  const isInfo = kind === "info";

  return (
    <div
      className={`app-toast${isError ? " app-toast-error" : ""}${isInfo ? " app-toast-info" : ""}${className ? ` ${className}` : ""}`}
      role={isError ? "alert" : "status"}
    >
      <span className="app-toast-mark">
        {isError ? <X size={14} /> : isInfo ? <Info size={14} /> : <Check size={14} />}
      </span>
      <span className="app-toast-message">
        {message}
        {linkLabel && (
          <>
            {" "}
            <button type="button" className="app-toast-link" onClick={onAction}>
              {linkLabel}
            </button>
          </>
        )}
      </span>
      <button
        type="button"
        className="app-toast-dismiss"
        aria-label="Dismiss notification"
        onClick={onDismiss}
      >
        <X size={14} />
      </button>
    </div>
  );
}
