"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../components/AuthProvider";

export default function LoginPage() {
  const { user, loading, loginWithGoogle } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#f8fafc",
        color: "#0f172a",
        padding: "24px",
      }}
    >
      <div
        style={{
          maxWidth: 520,
          width: "100%",
          background: "#ffffff",
          border: "1px solid rgba(0, 0, 0, 0.05)",
          borderRadius: 16,
          padding: "28px 28px 32px",
          boxShadow: "0 18px 60px rgba(15, 23, 42, 0.12)",
        }}
      >
        {/* 🔹 Honeywell AOG Zero branding */}
        <div
          style={{
            fontWeight: 800,
            fontSize: 40,
            letterSpacing: 0.5,
            marginBottom: 20,
            textAlign: "center",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
          }}
        >
          <span style={{ color: "#C32832" }}>Honeywell</span>
          <span className="title">AOG Zero</span>
          
        </div>

        <p
          style={{
            fontSize: 14,
            letterSpacing: 0.5,
            opacity: 0.85,
            marginBottom: 50,
            textAlign: "center",
          }}
        >
          
        </p>

        <h1
          style={{
            margin: "0 0 12px",
            marginTop: 32,
            fontSize: 32,
            fontWeight: 700,
            textAlign: "center",
          }}
        >
          Sign In with Google
        </h1>

        <p
          style={{
            margin: "0 0 24px",
            lineHeight: 1.6,
            opacity: 0.8,
            textAlign: "center",
          }}
        >
          Use your Google account to access the dashboard. Authentication is
          handled directly by Firebase in the browser.
        </p>

        <button
          onClick={loginWithGoogle}
          disabled={loading}
          style={{
            padding: "12px 16px",
            borderRadius: 10,
            background: "#C32832",
            color: "white",
            fontWeight: 700,
            border: "none",
            width: "100%",
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? "Signing in…" : "Sign In"}
        </button>
      </div>
    </main>
  );
}
