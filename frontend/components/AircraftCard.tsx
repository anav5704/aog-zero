"use client";

import Link from "next/link";

export type Flight = {
  flight_number?: string;
  origin?: string;
  destination?: string;
  departure_time?: string;
  arrival_time?: string;
  duration_minutes?: number;
};

export type Aircraft = {
  id: string | number;
  tail_number?: string;
  model?: string;
  health?: number; // 0-100
  last_flight?: Flight | null;
};

export default function AircraftCard({ aircraft }: { aircraft: Aircraft }) {
  const health = Math.max(0, Math.min(100, aircraft.health ?? 0));
  const healthColor =
    health >= 80 ? "var(--dark-green, #2a9d8f)" : health >= 50 ? "orange" : "var(--red)";

  return (
    <div className="card aircraft-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 12, opacity: 0.8 }}>Aircraft ID</div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>
            {aircraft.tail_number ?? `ID: ${aircraft.id}`}
          </div>
        </div>

        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 12, opacity: 0.7 }}>APU Health</div>
          <div style={{ fontWeight: 700, fontSize: 18 }}>{health}%</div>
        </div>
      </div>

      <div className="health-bar" aria-hidden>
        <div
          className="health-fill"
          style={{ width: `${health}%`, background: healthColor }}
        />
      </div>

      <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
        <Link href={`/dashboard/${aircraft.id}/logs`} className="btn">
          View Logs
        </Link>
        <Link href={`/dashboard/${aircraft.id}/sensors`} className="btn outline">
          View Sensors
        </Link>
      </div>
    </div>
  );
}