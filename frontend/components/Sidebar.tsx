"use client";

import Link from "next/link";

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <nav style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Link href="/dashboard" style={{ textAlign: "center" }}>Dashboard</Link>
        <Link href="/aircrafts" style={{ textAlign: "center" }}>Aircrafts</Link>
      </nav>
    </aside>
  );
}