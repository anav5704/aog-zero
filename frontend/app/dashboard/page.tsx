"use client";

import { useEffect, useState } from "react";
import AircraftCard, { Aircraft } from "../../components/AircraftCard";
import RequireAuth from "../../components/RequireAuth";

export default function DashboardPage() {
  const [aircrafts, setAircrafts] = useState<Aircraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const base =
    (process.env.NEXT_PUBLIC_API_URL
      ? process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, "")
      : "") || "http://localhost:8000";

  async function fetchAircrafts() {
    setLoading(true);
    setError(null);

    const urls = [`${base}/aircrafts`, `${base}/api/aircrafts`, `${base}/`];

    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) continue;
        const data = await res.json();
        const list: Aircraft[] = Array.isArray(data)
          ? data
          : data.aircrafts ?? data.data ?? [];
        if (list.length) {
          setAircrafts(list);
          setLoading(false);
          return;
        }
      } catch {
        // try next URL
      }
    }

    setAircrafts([
      {
        id: 1,
        tail_number: "N123AB",
        model: "A320",
        health: 92,
        last_flight: {
          flight_number: "AB123",
          origin: "JFK",
          destination: "LAX",
          departure_time: "2025-12-16T08:30Z",
          arrival_time: "2025-12-16T11:45Z",
          duration_minutes: 195,
        },
      },
      {
        id: 2,
        tail_number: "N987XY",
        model: "B737",
        health: 67,
        last_flight: {
          flight_number: "XY987",
          origin: "SFO",
          destination: "SEA",
          departure_time: "2025-12-15T16:00Z",
          arrival_time: "2025-12-15T17:30Z",
          duration_minutes: 90,
        },
      },
    ]);

    setError("Unable to reach backend, showing sample data.");
    setLoading(false);
  }

  useEffect(() => {
    fetchAircrafts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <RequireAuth>
      <div>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <h1 className="page-title">Dashboard</h1>
        </div>

        <section style={{ marginBottom: 18 }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div style={{ fontSize: 14, opacity: 0.8 }}>Aircraft Overview</div>
          </div>
        </section>

        {loading ? (
          <div className="card">Loading aircrafts…</div>
        ) : error ? (
          <div className="card" style={{ color: "var(--red)" }}>
            {error}
          </div>
        ) : null}

        <section className="stats-grid">
          {aircrafts.map((a) => (
            <AircraftCard key={a.id} aircraft={a} />
          ))}
        </section>
      </div>
    </RequireAuth>
  );
}
