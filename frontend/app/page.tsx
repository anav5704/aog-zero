"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../components/AuthProvider";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? "/dashboard" : "/login");
  }, [loading, user, router]);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "radial-gradient(circle at 20% 20%, #1e293b, #0f172a)",
        color: "#e2e8f0",
        padding: "24px",
      }}
    >
      <div
        style={{
          maxWidth: 480,
          width: "100%",
          background: "rgba(15, 23, 42, 0.8)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: 16,
          padding: "28px 28px 32px",
          boxShadow: "0 20px 70px rgba(0,0,0,0.45)",
          backdropFilter: "blur(6px)",
          textAlign: "center",
        }}
      >
        <p style={{ opacity: 0.75, margin: 0 }}>Redirecting…</p>
      </div>
    </main>
  );
}
