"use client";

import Link from "next/link";

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <nav style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Link href="/dashboard">Dashboard</Link>
        <Link href="/aircrafts">Aircrafts</Link>
      </nav>
    </aside>
  );
}