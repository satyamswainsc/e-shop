import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import {
  ArrowLeft,
  ArrowRight,
  LockKeyhole,
  MessageSquareText,
  Eye,
  EyeOff,
  Headphones,
  CheckCircle2,
} from "lucide-react";

import NotificationToast from "../components/NotificationToast";
import "./Login.css";

const API = "http://localhost:5000/api/auth";
const OTP_ENTRY_MESSAGE =
  "Enter the verification code configured for your account. Demo mode: no SMS is sent; use the code saved to your account.";
const OTP_DEMO_MESSAGE =
  "Demo mode: SMS delivery is not configured. Use the code saved to your account.";

export default function Login() {
  const navigate = useNavigate();

  const [phone, setPhone] = useState("");
  const [step, setStep] = useState("phone");
  const [method, setMethod] = useState("");

  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resendMessage, setResendMessage] = useState("");
  const otpInputRefs = useRef([]);

  const isPhoneValid = /^\d{8}$/.test(phone);

  useEffect(() => {
    if (!resendMessage) return undefined;
    const timer = window.setTimeout(() => setResendMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [resendMessage]);

  function reset() {
    setStep("phone");
    setMethod("");
    setOtp("");
    setPassword("");
    setError("");
    setResendMessage("");
  }

  function goBack() {
    setError("");

    if (step === "credentials") {
      setStep("method");
      setOtp("");
      setPassword("");
      setResendMessage("");
    } else {
      reset();
    }
  }

  async function checkPhone(e) {
    e.preventDefault();
    setError("");

    if (!isPhoneValid) {
      setError("Please enter a valid 8-digit Tunisian number.");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(`${API}/check-phone`, {
        countryCode: "+216",
        phone,
      });

      if (response.data.exists === true) {
        setStep("method");
      } else {
        setError("This phone number is not registered.");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to connect to the server."
      );
    } finally {
      setLoading(false);
    }
  }

  function chooseMethod(selectedMethod) {
    setMethod(selectedMethod);
    setStep("credentials");
    setError("");
    setResendMessage(selectedMethod === "otp" ? OTP_ENTRY_MESSAGE : "");
    setOtp("");
    setPassword("");
  }

  function updateOtpDigit(index, value) {
    const digits = value.replace(/\D/g, "");

    if (digits.length > 1) {
      const pastedOtp = digits.slice(0, 6 - index);
      setOtp((currentOtp) => {
        const nextOtp = currentOtp.padEnd(6, " ").split("");
        pastedOtp.split("").forEach((digit, offset) => {
          nextOtp[index + offset] = digit;
        });
        return nextOtp.join("");
      });
      otpInputRefs.current[Math.min(index + pastedOtp.length, 5)]?.focus();
    } else {
      setOtp((currentOtp) => {
        const nextOtp = currentOtp.padEnd(6, " ").split("");
        nextOtp[index] = digits;
        return nextOtp.join("");
      });

      if (digits && index < 5) {
        otpInputRefs.current[index + 1]?.focus();
      }
    }

    setError("");
    setResendMessage("");
  }

  function handleOtpKeyDown(index, event) {
    if (
      event.key === "Backspace" &&
      !event.currentTarget.value &&
      index > 0
    ) {
      otpInputRefs.current[index - 1]?.focus();
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setError("");

    if (method === "otp" && !/^\d{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    if (method === "password" && !password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);

    try {
      const payload = {
        countryCode: "+216",
        phone,
        method,
      };

      if (method === "otp") {
        payload.otp = otp;
      } else {
        payload.password = password;
      }

      const response = await axios.post(`${API}/login`, payload);

      if (!response.data.token) {
        throw new Error("Authentication token missing.");
      }

      localStorage.setItem("token", response.data.token);

      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        method === "otp" && err.response?.status === 401
          ? "Invalid code. Check and try again."
          : err.response?.data?.message ||
              "Invalid phone number or credentials."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-layout">

        {/* LEFT BRAND PANEL */}
        <aside className="brand-panel">
          <div className="decor-circle circle-one" />
          <div className="decor-circle circle-two" />
          <div className="decor-circle circle-three" />
          <div className="decor-circle circle-four" />
          <div className="decor-circle circle-five" />
          <div className="decor-circle circle-six" />

          <div className="e-shop-logo">E-Shop</div>
        </aside>

        {/* RIGHT LOGIN PANEL */}
        <section className="login-panel">

          <header className="login-header">
            {step !== "phone" && (
              <button
                type="button"
                className="home-link"
                onClick={goBack}
              >
                <ArrowLeft size={17} strokeWidth={1.8} />
                <span>Back</span>
              </button>
            )}
          </header>

          <main className="login-main">
            <div className="login-form-container">

              <h1>Welcome to E-Shop</h1>

              <p className="login-subtitle">
                {step === "credentials" && method === "otp"
                  ? `To complete the process, enter the 6-digit code configured for +216 *** *** ${phone.slice(-2)}`
                  : "Hey, enter your details to sign in to your account"}
              </p>

              {/* STEP 1: PHONE NUMBER */}
              {step === "phone" && (
                <form onSubmit={checkPhone}>
                  <div className="form-label-row">
                    <label htmlFor="phone">
                      Ooredoo Number <span className="required">*</span>
                    </label>
                  </div>

                  <div className="phone-field">
                    <div className="country-prefix">
                      <svg
                        className="tunisia-flag"
                        viewBox="0 0 100 100"
                        role="img"
                        aria-label="Tunisia flag"
                      >
                        <circle cx="50" cy="50" r="48" fill="#ed0017" />
                        <circle cx="50" cy="50" r="34" fill="#fff" />
                        <circle cx="46" cy="50" r="18" fill="#ed0017" />
                        <circle cx="53" cy="50" r="15" fill="#fff" />
                        <path
                          d="m61 40 2.9 6.1 6.7.8-4.9 4.5 1.3 6.6-6-3.3-5.8 3.3 1.1-6.6-4.9-4.5 6.7-.8z"
                          fill="#ed0017"
                        />
                      </svg>
                      <span>+216</span>
                    </div>

                    <input
                      id="phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="20 000 000"
                      maxLength={8}
                      value={phone}
                      onChange={(e) => {
                        setPhone(
                          e.target.value.replace(/\D/g, "")
                        );
                        setError("");
                      }}
                      required
                    />
                  </div>

                  <button
                    className="primary-button"
                    type="submit"
                    disabled={!isPhoneValid || loading}
                  >
                    {loading ? "Checking..." : "Login"}
                  </button>
                </form>
              )}

              {/* STEP 2: CHOOSE LOGIN METHOD */}
              {step === "method" && (
                <div className="method-container">
                  <div className="verified-number">
                    <CheckCircle2 size={18} />
                    <span>+216 {phone}</span>
                  </div>

                  <h2>Choose your login method</h2>
                  <p className="method-description">
                    Select how you would like to sign in.
                  </p>

                  <button
                    type="button"
                    className="method-card"
                    onClick={() => chooseMethod("otp")}
                  >
                    <span className="method-icon">
                      <MessageSquareText size={23} />
                    </span>

                    <span className="method-text">
                      <strong>Login with OTP</strong>
                      <small>Use your verification code</small>
                    </span>

                    <ArrowRight size={19} />
                  </button>

                  <button
                    type="button"
                    className="method-card"
                    onClick={() => chooseMethod("password")}
                  >
                    <span className="method-icon">
                      <LockKeyhole size={23} />
                    </span>

                    <span className="method-text">
                      <strong>Login with Password</strong>
                      <small>Use your account password</small>
                    </span>

                    <ArrowRight size={19} />
                  </button>
                </div>
              )}

              {/* STEP 3: ENTER OTP OR PASSWORD */}
              {step === "credentials" && (
                <form onSubmit={handleLogin}>

                  {method === "password" && (
                    <div className="verified-number">
                      <CheckCircle2 size={18} />
                      <span>+216 {phone}</span>
                    </div>
                  )}

                  {method === "password" && (
                    <>
                      <h2>Enter your password</h2>
                      <p className="method-description">
                        Enter the password associated with your account.
                      </p>
                    </>
                  )}

                  {method === "otp" ? (
                    <div className="otp-group">
                      <label className="otp-label" htmlFor="otp-0">
                        Enter the code <span className="required">*</span>
                      </label>

                      <div className="otp-fields" role="group" aria-label="6-digit verification code">
                        {Array.from({ length: 6 }, (_, index) => (
                          <input
                            key={index}
                            ref={(element) => {
                              otpInputRefs.current[index] = element;
                            }}
                            id={`otp-${index}`}
                            className={`otp-digit${error ? " invalid" : ""}`}
                            type="text"
                            inputMode="numeric"
                            autoComplete={index === 0 ? "one-time-code" : "off"}
                            aria-label={`Verification code digit ${index + 1}`}
                            aria-invalid={Boolean(error)}
                            value={/\d/.test(otp[index] || "") ? otp[index] : ""}
                            maxLength={6}
                            onChange={(event) =>
                              updateOtpDigit(index, event.target.value)
                            }
                            onKeyDown={(event) =>
                              handleOtpKeyDown(index, event)
                            }
                            required={index === 0}
                          />
                        ))}
                      </div>

                      {error && (
                        <div className="otp-error" role="alert">
                          <span className="error-indicator">!</span>
                          {error}
                        </div>
                      )}

                    </div>
                  ) : (
                    <div className="form-group">
                      <label htmlFor="password">
                        Password
                      </label>

                      <div className="password-wrapper">
                        <input
                          id="password"
                          type={showPassword ? "text" : "password"}
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            setError("");
                          }}
                          required
                        />

                        <button
                          type="button"
                          className="password-toggle"
                          aria-label={
                            showPassword
                              ? "Hide password"
                              : "Show password"
                          }
                          onClick={() =>
                            setShowPassword(!showPassword)
                          }
                        >
                          {showPassword ? (
                            <EyeOff size={19} />
                          ) : (
                            <Eye size={19} />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    className="primary-button"
                    type="submit"
                    disabled={
                      loading ||
                      (method === "otp"
                          ? !/^\d{6}$/.test(otp)
                        : !password)
                    }
                  >
                    {loading ? "Verifying..." : "Login"}
                  </button>

                  {method === "otp" ? (
                    <>
                      <p className="resend-row">
                        Didn&apos;t receive a code?{" "}
                        <button
                          type="button"
                          onClick={() => {
                            setError("");
                            setResendMessage(OTP_DEMO_MESSAGE);
                          }}
                        >
                          Resend link
                        </button>
                      </p>
                      <button
                        type="button"
                        className="change-method"
                        onClick={() => {
                          setStep("method");
                          setOtp("");
                          setPassword("");
                          setError("");
                          setResendMessage("");
                        }}
                      >
                        Choose another login method
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="change-method"
                      onClick={() => {
                        setStep("method");
                        setOtp("");
                        setPassword("");
                        setError("");
                      }}
                    >
                      Choose another login method
                    </button>
                  )}
                </form>
              )}

              {error && !(step === "credentials" && method === "otp") && (
                <div className="error-box" role="alert">
                  {error}
                </div>
              )}

              {!(step === "credentials" && method === "otp") && (
                <div className="support-section">
                  <Headphones size={15} />
                  <span>Need assistance?</span>
                  <a href="mailto:support@example.com">
                    Contact our support
                  </a>
                </div>
              )}

            </div>
          </main>

          <footer className="login-footer">
            <span>Copyright © 2026 E-Shop. All rights reserved.</span>
          </footer>

        </section>
      </div>
      {resendMessage && (
        <NotificationToast
          kind="info"
          className="login-toast"
          message={resendMessage}
          onDismiss={() => setResendMessage("")}
        />
      )}
    </div>
  );
}