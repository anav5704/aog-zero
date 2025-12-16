import Link from "next/link";
import { redirect } from "next/navigation";
import { withAuth } from "@workos-inc/authkit-nextjs";

export default async function Home() {
  const { user } = await withAuth({ ensureSignedIn: true });

  if (user) {
    redirect("/dashboard");
  }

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
      {/*@ts-expect-error: testing auth*/}
      <p>Welcome back{user.firstName && `, ${user.firstName}`}</p>
      <div
        style={{
          maxWidth: 520,
          width: "100%",
          background: "rgba(15, 23, 42, 0.8)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: 16,
          padding: "28px 28px 32px",
          boxShadow: "0 20px 70px rgba(0,0,0,0.45)",
          backdropFilter: "blur(6px)",
        }}
      >
        <p
          style={{
            fontSize: 14,
            letterSpacing: 0.5,
            opacity: 0.85,
            marginBottom: 8,
          }}
        >
          Flight Ops Control
        </p>
        <h1 style={{ margin: "0 0 12px", fontSize: 32, fontWeight: 700 }}>
          Sign in to continue
        </h1>
        <p style={{ margin: "0 0 24px", lineHeight: 1.6, opacity: 0.8 }}>
          Access the dashboard to review aircraft health, recent flights, and
          live activity. We use WorkOS AuthKit for secure authentication.
        </p>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <Link
            href="/login"
            prefetch={false}
            style={{
              padding: "12px 16px",
              borderRadius: 10,
              background: "linear-gradient(135deg, #22d3ee, #2563eb)",
              color: "#0b1224",
              fontWeight: 700,
              textDecoration: "none",
              textAlign: "center",
              flexShrink: 0,
              boxShadow: "0 12px 40px rgba(34, 211, 238, 0.28)",
            }}
          >
            Continue with WorkOS
          </Link>
          <div style={{ fontSize: 13, opacity: 0.75 }}>
            Redirects to your SSO provider. Already signed in? You will be taken
            straight to your dashboard.
          </div>
        </div>
      </div>
    </main>
  );
}
