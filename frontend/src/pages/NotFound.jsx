import { useNavigate } from "react-router-dom";

import "./NotFound.css";

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <main className="not-found-page">
      <section className="not-found-card" aria-labelledby="not-found-title">
        <p className="not-found-code">404</p>
        <h1 id="not-found-title">Page not found</h1>
        <p>The page you are looking for does not exist or may have moved.</p>
        <button type="button" onClick={() => navigate("/dashboard")}>
          Back to E-Shop
        </button>
      </section>
    </main>
  );
}
