"use client";

import { useEffect, useState } from "react";

type Aircraft = {
  id: number | string;
  tail_number?: string | null;
  health?: number | null;
};

export default function Chart() {
  const [aircrafts, setAircrafts] = useState<Aircraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const base =
    (process.env.NEXT_PUBLIC_API_URL ? process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, "") : "") ||
    "http://localhost:8000";

  useEffect(() => {
    let mounted = true;
    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${base}/aircrafts`, { cache: "no-store" });
        if (!res.ok) throw new Error(`Status ${res.status}`);
        const data = await res.json();
        if (!mounted) return;
        setAircrafts(Array.isArray(data) ? data : data.aircrafts ?? []);
      } catch (err: any) {
        setError("Unable to load aircrafts (check API / CORS)");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchData();
    return () => {
      mounted = false;
    };
  }, [base]);

  if (loading) return <div className="chart">Loading chart…</div>;
  if (error) return <div className="chart" style={{ color: "var(--red)" }}>{error}</div>;
  if (!aircrafts.length) return <div className="chart">No aircrafts to display</div>;

  const normalized = aircrafts.map((a) => ({ ...a, health: Math.max(0, Math.min(100, a.health ?? 0)) }));
  const avg = Math.round(normalized.reduce((s, a) => s + (a.health ?? 0), 0) / normalized.length);
  const sorted = [...normalized].sort((a, b) => (b.health ?? 0) - (a.health ?? 0));

  const buckets = {
    good: sorted.filter((a) => (a.health ?? 0) >= 80).length,
    fair: sorted.filter((a) => (a.health ?? 0) >= 50 && (a.health ?? 0) < 80).length,
    poor: sorted.filter((a) => (a.health ?? 0) < 50).length,
  };

  const barColor = (h: number) => (h >= 80 ? "#2a9d8f" : h >= 50 ? "#f59e0b" : "var(--red)");

  return (
    <section className="chart summary-chart" aria-label="Aircraft health summary">
      <div className="chart-header">
        <div className="avg-block">
          <div className="avg-title">Avg health</div>
          <div className="avg-value">{avg}%</div>
          <div className="avg-bar" aria-hidden>
            <div className="avg-fill" style={{ width: `${avg}%`, background: avg >= 80 ? "#2a9d8f" : avg >= 50 ? "#f59e0b" : "var(--red)" }} />
          </div>
        </div>

        <div className="legend-block">
          <div className="legend-item"><span className="legend-swatch" style={{ background: "#2a9d8f" }} /> Good ({buckets.good})</div>
          <div className="legend-item"><span className="legend-swatch" style={{ background: "#f59e0b" }} /> Fair ({buckets.fair})</div>
          <div className="legend-item"><span className="legend-swatch" style={{ background: "var(--red)" }} /> Poor ({buckets.poor})</div>
        </div>
      </div>

      <div className="chart-body">
        {sorted.map((a) => (
          <div className="bar-row" key={a.id} title={`${a.tail_number ?? `ID ${a.id}`} — ${a.health}%`}>
            <div className="bar-label">{a.tail_number ?? `ID ${a.id}`}</div>
            <div className="bar-track" aria-hidden>
              <div className="bar-fill" style={{ width: `${a.health}%`, background: barColor(a.health ?? 0) }} />
            </div>
            <div className="bar-value">{a.health}%</div>
          </div>
        ))}
      </div>
    </section>
  );
}