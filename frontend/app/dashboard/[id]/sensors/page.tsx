"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ApuChartPanel,
  ApuData,
  MultiSensorChart,
  SensorData,
} from "../../../../components/ui/sensor-chart";

interface SensorApiResponse {
  aircraft_id: number;
  tail_number: string | null;
  model: string | null;
  apus: ApuData[];
}

export default function SensorsPage() {
  const params = useParams();
  const aircraftId = params.id as string;

  const [data, setData] = useState<SensorApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"individual" | "combined">(
    "individual"
  );

  const base =
    (process.env.NEXT_PUBLIC_API_URL
      ? process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, "")
      : "") || "http://localhost:8000";

  async function fetchSensorData() {
    setLoading(true);
    setError(null);

    const urls = [
      `${base}/aircrafts/${aircraftId}/sensors`,
      `${base}/api/aircrafts/${aircraftId}/sensors`,
    ];

    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) continue;
        const responseData: SensorApiResponse = await res.json();
        setData(responseData);
        setLoading(false);
        return;
      } catch {
        // try next URL
      }
    }

    // Fallback sample data if backend not available
    const sampleData: SensorApiResponse = {
      aircraft_id: parseInt(aircraftId) || 1,
      tail_number: "N123AB",
      model: "A320",
      apus: [
        {
          id: 1,
          serial_number: "APU-001-A",
          sensors: [
            {
              id: 1,
              type: "oil_temperature",
              readings: generateSampleReadings(85, 120, 20),
            },
            {
              id: 2,
              type: "combustion_temperature",
              readings: generateSampleReadings(400, 650, 20),
            },
            {
              id: 3,
              type: "rpm",
              readings: generateSampleReadings(35000, 42000, 20),
            },
          ],
        },
        {
          id: 2,
          serial_number: "APU-002-B",
          sensors: [
            {
              id: 4,
              type: "pressure",
              readings: generateSampleReadings(14, 18, 20),
            },
            {
              id: 5,
              type: "vibration",
              readings: generateSampleReadings(0.5, 2.5, 20),
            },
            {
              id: 6,
              type: "ambient_temperature",
              readings: generateSampleReadings(15, 35, 20),
            },
          ],
        },
      ],
    };

    setData(sampleData);
    setError("Unable to reach backend – showing sample data.");
    setLoading(false);
  }

  useEffect(() => {
    fetchSensorData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aircraftId]);

  // Get all sensors from all APUs for combined view
  const allSensors: SensorData[] =
    data?.apus.flatMap((apu) => apu.sensors) ?? [];

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Link
          href="/dashboard"
          className="btn"
          style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
        >
          ← Back to Dashboard
        </Link>
      </div>

      <h1 style={{ marginTop: 0, marginBottom: 8 }}>
        Sensor Data
        {data?.tail_number && (
          <span style={{ fontWeight: 400, opacity: 0.7 }}>
            {" "}
            – {data.tail_number}
          </span>
        )}
      </h1>

      {data?.model && (
        <p style={{ margin: 0, marginBottom: 24, opacity: 0.7 }}>
          Model: {data.model}
        </p>
      )}

      <section style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ fontSize: 14, opacity: 0.8 }}>APU Sensor Overview</div>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button
              onClick={() => setViewMode("individual")}
              className={`btn ${viewMode === "individual" ? "" : "outline"}`}
              style={{ padding: "6px 12px", borderRadius: 6 }}
            >
              Individual
            </button>
            <button
              onClick={() => setViewMode("combined")}
              className={`btn ${viewMode === "combined" ? "" : "outline"}`}
              style={{ padding: "6px 12px", borderRadius: 6 }}
            >
              Combined
            </button>
            <button
              onClick={() => fetchSensorData()}
              className="btn outline"
              style={{ padding: "6px 12px", borderRadius: 6 }}
            >
              Refresh
            </button>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="card">Loading sensor data…</div>
      ) : error ? (
        <div className="card" style={{ color: "var(--red)" }}>
          {error}
        </div>
      ) : null}

      {!loading && data && (
        <>
          {viewMode === "individual" ? (
            <>
              {data.apus.length === 0 ? (
                <div className="card">No APUs found for this aircraft.</div>
              ) : (
                data.apus.map((apu) => <ApuChartPanel key={apu.id} apu={apu} />)
              )}
            </>
          ) : (
            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ marginTop: 0, marginBottom: 16 }}>
                All Sensors Combined
              </h3>
              {allSensors.length === 0 ? (
                <div className="text-center text-gray-500 py-8">
                  No sensor data available
                </div>
              ) : (
                <MultiSensorChart
                  sensors={allSensors}
                  title="Sensor Readings Over Time"
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Helper function to generate sample readings
function generateSampleReadings(
  min: number,
  max: number,
  count: number
): { timestamp: string; value: number }[] {
  const readings = [];
  const now = new Date();

  for (let i = count - 1; i >= 0; i--) {
    const timestamp = new Date(now.getTime() - i * 60000); // Every minute
    const value = min + Math.random() * (max - min);
    readings.push({
      timestamp: timestamp.toISOString(),
      value: parseFloat(value.toFixed(2)),
    });
  }

  return readings;
}
