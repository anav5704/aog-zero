"use client";

import { useAuth } from "@workos-inc/authkit-nextjs/components";

export default function Navbar() {
  const { user } = useAuth();

  return (
    <nav className="navbar">
      <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: 0.5 }}>
        <span className="brand">Honeywell</span>{" "}
        <span className="title">After Market Diagnostics</span>
      </div>
      {user && (
        <div style={{ marginLeft: "auto", fontSize: 14, opacity: 0.85 }}>
          Welcome back{user?.firstName ? `, ${user.firstName}` : ""}
          {" · "}
          <a href="/api/logout" style={{ color: "#ef4444", textDecoration: "underline" }}>
            Logout
          </a>
        </div>
      )}
    </nav>
  );
}