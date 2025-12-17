"use client";

import { useAuth } from "./AuthProvider";

export default function Navbar() {
  const { user, loading, loginWithGoogle, logout } = useAuth();

  return (
    <nav className="navbar">
      <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: 0.5 }}>
        <span className="brand">Honeywell</span>{" "}
        <span className="title">AOG Zero</span>
      </div>

      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 12 }}>
        {user ? (
          <>
            <div style={{ textAlign: "right", lineHeight: 1.2 }}>
              <div style={{ fontWeight: 700 }}>{user.displayName || user.email}</div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>
                {user.email}
              </div>
            </div>
            <button
              className="btn outline"
              onClick={logout}
              disabled={loading}
              style={{ padding: "6px 12px", borderRadius: 6 }}
            >
              Sign out
            </button>
          </>
        ) : (
          <button
            className="btn"
            onClick={loginWithGoogle}
            disabled={loading}
            style={{ padding: "6px 12px", borderRadius: 6 }}
          >
            Sign in
          </button>
        )}
      </div>
    </nav>
  );
}
