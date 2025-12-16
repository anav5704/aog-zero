"use client";

import React from "react";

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
          <div style={{ fontSize: 12, opacity: 0.8 }}>
            {aircraft.model ?? "Unknown model"}
          </div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>
            {aircraft.tail_number ?? `ID: ${aircraft.id}`}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 12, opacity: 0.7 }}>Health</div>
          <div style={{ fontWeight: 700, fontSize: 18 }}>{health}%</div>
        </div>
      </div>

      <div className="health-bar" aria-hidden>
        <div
          className="health-fill"
          style={{ width: `${health}%`, background: healthColor }}
        />
      </div>

      <div style={{ marginTop: 12 }}>
        <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6 }}>Last Flight</div>
        {aircraft.last_flight ? (
          <div style={{ fontSize: 14 }}>
            <div>
              <strong>{aircraft.last_flight.flight_number ?? "—"}</strong>{" "}
              {aircraft.last_flight.origin ?? "?"} → {aircraft.last_flight.destination ?? "?"}
            </div>
            <div style={{ fontSize: 12, opacity: 0.8 }}>
              {aircraft.last_flight.departure_time ?? "—"} → {aircraft.last_flight.arrival_time ?? "—"}{" "}
              {aircraft.last_flight.duration_minutes ? `• ${aircraft.last_flight.duration_minutes}m` : ""}
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 14, opacity: 0.8 }}>No recent flights</div>
        )}
      </div>
    </div>
  );
}