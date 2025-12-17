"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";

export default function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();

  const isActive = (href: string) => {
    if (href === "/dashboard") {
      return pathname === "/dashboard" || pathname.startsWith("/dashboard/");
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  if (!user) return null;

  return (
    <aside className="sidebar">
      <nav style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Link
          href="/dashboard"
          className={isActive("/dashboard") ? "active" : ""}
          style={{ textAlign: "center" }}
        >
          Dashboard
        </Link>
        <Link
          href="/aircrafts"
          className={isActive("/aircrafts") ? "active" : ""}
          style={{ textAlign: "center" }}
        >
          Aircrafts
        </Link>
      </nav>
    </aside>
  );
}
