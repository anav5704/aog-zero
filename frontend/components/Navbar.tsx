"use client";

export default function Navbar() {
  return (
    <nav className="navbar">
      <div style={{ fontWeight: 800, fontSize: 18, letterSpacing: 0.5 }}>
        <span className="brand">Honeywell</span>{" "}
        <span className="title">Dashboard</span>
      </div>
    </nav>
  );
}