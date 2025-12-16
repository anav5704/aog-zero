"use client";

import Link from "next/link";

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div style={{ fontWeight: 700, marginBottom: 12 }}>Menu</div>
      <nav style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Link href="/dashboard">Dashboard</Link>
        <Link href="/">Home</Link>
        <Link href="/aircrafts">Aircrafts</Link>
      </nav>
    </aside>
  );
}