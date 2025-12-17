"use client";

import { usePathname } from "next/navigation";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideChrome = pathname === "/login";

  if (hideChrome) {
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />
      <div className="app-container">
        <Sidebar />
        <main className="content">{children}</main>
      </div>
    </>
  );
}
