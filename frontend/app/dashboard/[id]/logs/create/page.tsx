"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";

export default function CreateLogPage() {
  const params = useParams();
  const router = useRouter();
  const aircraftId = params.id as string;

  // Initialize date with current datetime
  const now = new Date();
  const defaultDateTime = now.toISOString().slice(0, 16);
  
  // Calculate min/max dates for validation
  const maxDate = now.toISOString().slice(0, 16);
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const minDate = oneYearAgo.toISOString().slice(0, 16);

  const [flightHours, setFlightHours] = useState("");
  const [dateLogged, setDateLogged] = useState(defaultDateTime);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const base =
    (process.env.NEXT_PUBLIC_API_URL
      ? process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, "")
      : "") || "http://localhost:8000";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!flightHours || isNaN(parseFloat(flightHours))) {
      setError("Please enter valid flight hours");
      setLoading(false);
      return;
    }

    const parsedHours = parseFloat(flightHours);

    // Validate: max 4 digits before decimal
    if (parsedHours >= 10000) {
      setError("Flight hours cannot exceed 9999");
      setLoading(false);
      return;
    }

    if (parsedHours <= 0) {
      setError("Flight hours must be greater than 0");
      setLoading(false);
      return;
    }

    // Round to 3 decimal places
    const roundedHours = Math.round(parsedHours * 1000) / 1000;

    // Validate date
    if (dateLogged) {
      const logDate = new Date(dateLogged);
      const now = new Date();
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

      if (logDate > now) {
        setError("Date cannot be in the future");
        setLoading(false);
        return;
      }

      if (logDate < oneYearAgo) {
        setError("Date must be within the last year");
        setLoading(false);
        return;
      }
    }

    const payload: { flight_hours: number; date_logged?: string } = {
      flight_hours: roundedHours,
    };

    if (dateLogged) {
      payload.date_logged = new Date(dateLogged).toISOString();
    }

    const urls = [
      `${base}/aircrafts/${aircraftId}/logs`,
      `${base}/api/aircrafts/${aircraftId}/logs`,
    ];

    for (const url of urls) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          toast.success("Flight log created successfully!");
          setLoading(false);
          router.push(`/dashboard/${aircraftId}/logs`);
          return;
        } else {
          const errorData = await res.json().catch(() => ({}));
          console.error("API error:", res.status, errorData);
        }
      } catch (err) {
        console.error("Network error:", err);
        // try next URL
      }
    }

    toast.error("Failed to create log. Please try again.");
    setLoading(false);
  }

  function handleCancel() {
    router.back();
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Add Flight Log</h1>
      </div>
      <p style={{ margin: 0, marginBottom: 24, opacity: 0.7 }}>
        Aircraft ID: {aircraftId}
      </p>

      {error && (
        <div className="card" style={{ color: "var(--red)", marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="card">
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 20 }}>
            <label
              htmlFor="flightHours"
              style={{
                display: "block",
                fontSize: 14,
                fontWeight: 600,
                marginBottom: 8,
              }}
            >
              Flight Hours *
            </label>
            <input
              id="flightHours"
              type="number"
              step="0.001"
              min="0.001"
              max="9999.999"
              value={flightHours}
              onChange={(e) => {
                const value = e.target.value;
                // Allow empty, or valid numbers up to 4 digits with up to 3 decimals
                if (value === '' || /^\d{0,4}(\.\d{0,3})?$/.test(value)) {
                  setFlightHours(value);
                }
              }}
              placeholder="e.g. 5.5"
              required
              style={{
                width: "100%",
                maxWidth: 300,
                padding: "10px 14px",
                borderRadius: 6,
                border: "1px solid rgba(0,0,0,0.15)",
                fontSize: 14,
              }}
            />
            <p style={{ fontSize: 12, opacity: 0.6, marginTop: 4 }}>
              Must be greater than 0, max 4 digits, up to 3 decimal places
            </p>
          </div>

          <div style={{ marginBottom: 24 }}>
            <label
              htmlFor="dateLogged"
              style={{
                display: "block",
                fontSize: 14,
                fontWeight: 600,
                marginBottom: 8,
              }}
            >
              Date & Time
            </label>
            <input
              id="dateLogged"
              type="datetime-local"
              value={dateLogged}
              onChange={(e) => setDateLogged(e.target.value)}
              min={minDate}
              max={maxDate}
              style={{
                width: "100%",
                maxWidth: 300,
                padding: "10px 14px",
                borderRadius: 6,
                border: "1px solid rgba(0,0,0,0.15)",
                fontSize: 14,
              }}
            />
            <p style={{ fontSize: 12, opacity: 0.6, marginTop: 4 }}>
              Must be within the last year and not in the future
            </p>
          </div>

          <div style={{ display: "flex", gap: 12 }}>
            <button
              type="submit"
              className="btn"
              disabled={loading}
              style={{
                padding: "10px 24px",
                borderRadius: 6,
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? "Creating..." : "Create Log"}
            </button>
            <button
              type="button"
              className="btn outline"
              onClick={handleCancel}
              disabled={loading}
              style={{ padding: "10px 24px", borderRadius: 6 }}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
