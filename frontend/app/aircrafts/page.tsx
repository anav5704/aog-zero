"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

type Aircraft = {
  id: number;
  tail_number: string;
  model?: string;
};

const sampleAircrafts: Aircraft[] = [
  { id: 1, tail_number: "N123AB", model: "A320" },
  { id: 2, tail_number: "N987XY", model: "B737" },
  { id: 3, tail_number: "N555ZZ", model: "A350" },
];

export default function CrudFlightPage() {
  const router = useRouter();
  const [aircrafts, setAircrafts] = useState<Aircraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Create form states
  const [showCreateDropdown, setShowCreateDropdown] = useState(false);
  const [formTail, setFormTail] = useState("");

  const base =
    (process.env.NEXT_PUBLIC_API_URL ? process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, "") : "") ||
    "http://localhost:8000";

  async function fetchAircrafts() {
    setLoading(true);
    try {
      const urls = [`${base}/aircrafts`, `${base}/api/aircrafts`, `${base}/`];
      for (const url of urls) {
        try {
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) continue;
          const data = await res.json();
          const list: Aircraft[] = Array.isArray(data) ? data : data.aircrafts ?? data.data ?? [];
          if (list.length) {
            setAircrafts(list);
            setLoading(false);
            return;
          }
        } catch {
          // try next
        }
      }
      setAircrafts(sampleAircrafts);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAircrafts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function createAircraft() {
    setFormTail("");
    setShowCreateDropdown(true);
  }

  async function confirmCreate() {
    const trimmedTail = formTail.trim();
    
    if (!trimmedTail) {
      toast.error("Please provide a tail number");
      return;
    }

    // Validate: max 8 characters
    if (trimmedTail.length > 8) {
      toast.error("Tail number must be 8 characters or less");
      return;
    }

    // Validate: alphanumeric only (no special characters)
    const alphanumericRegex = /^[a-zA-Z0-9]+$/;
    if (!alphanumericRegex.test(trimmedTail)) {
      toast.error("Tail number must contain only letters and numbers");
      return;
    }

    // Randomly assign a model from available aircraft models
    const availableModels = [
      "Boeing 737-800",
      "Boeing 787-9",
      "Airbus A320",
      "Airbus A350"
    ];
    const randomModel = availableModels[Math.floor(Math.random() * availableModels.length)];

    const payload: any = { tail_number: trimmedTail, model: randomModel, generate_sensors: true };

    let created: Aircraft | null = null;
    try {
      const res = await fetch(`${base}/aircrafts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) created = await res.json();
    } catch {
      // ignore network errors
    }

    if (created == null) {
      const synthetic: Aircraft = {
        id: Math.max(0, ...aircrafts.map((a) => a.id)) + 1,
        tail_number: payload.tail_number,
      };
      setAircrafts((s) => [...s, synthetic]);
      toast.success(`Created plane ${synthetic.tail_number} (local)`);
    } else {
      setAircrafts((s) => [...s, created]);
      toast.success(`Created plane ${created.tail_number}`);
    }

    setShowCreateDropdown(false);
    setFormTail("");
  }

  function cancelCreate() {
    setShowCreateDropdown(false);
    setFormTail("");
  }

  function addLog(aircraftId: number) {
    router.push(`/dashboard/${aircraftId}/logs/create`);
  }

  // Filter aircrafts by search query
  const filteredAircrafts = useMemo(() => {
    if (!searchQuery.trim()) return aircrafts;
    const query = searchQuery.toLowerCase();
    return aircrafts.filter((a) => 
      a.tail_number?.toLowerCase().includes(query)
    );
  }, [aircrafts, searchQuery]);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Aircrafts</h1>
        <button
          className="btn"
          onClick={createAircraft}
          style={{ padding: "8px 16px", borderRadius: 6 }}
        >
          Create Plane
        </button>
      </div>

      {showCreateDropdown && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ marginTop: 0, marginBottom: 16 }}>New Aircraft</h3>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: "block", fontSize: 12, opacity: 0.7, marginBottom: 4 }}>
              Tail Number
            </label>
            <input
              type="text"
              value={formTail}
              onChange={(e) => {
                // Only allow alphanumeric characters
                const value = e.target.value.replace(/[^a-zA-Z0-9]/g, '');
                setFormTail(value);
              }}
              maxLength={8}
              placeholder="e.g. N123AB"
              style={{
                width: "100%",
                maxWidth: 300,
                padding: "8px 12px",
                borderRadius: 6,
                border: "1px solid rgba(0,0,0,0.1)",
                fontSize: 14,
              }}
            />
            <div style={{ fontSize: 11, opacity: 0.5, marginTop: 4 }}>
              Max 8 characters, letters and numbers only
            </div>
          </div>
          <p style={{ fontSize: 12, opacity: 0.6, margin: "0 0 16px 0" }}>
            Sensors are generated randomly on the backend.
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="btn"
              onClick={confirmCreate}
              style={{ padding: "8px 16px", borderRadius: 6 }}
            >
              Confirm Create
            </button>
            <button
              className="btn outline"
              onClick={cancelCreate}
              style={{ padding: "8px 16px", borderRadius: 6 }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <section style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ fontSize: 14, opacity: 0.8 }}>Aircraft List</div>
          <div style={{ marginLeft: "auto" }}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by tail number..."
              style={{
                padding: "8px 12px",
                borderRadius: 6,
                border: "1px solid rgba(0,0,0,0.1)",
                fontSize: 13,
                width: 200,
              }}
            />
          </div>
        </div>
      </section>

      {loading ? (
        <div className="card">Loading aircrafts…</div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          {filteredAircrafts.length === 0 ? (
            <div style={{ padding: 24, textAlign: "center", opacity: 0.7 }}>
              {searchQuery ? "No aircrafts match your search." : "No aircrafts found."}
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ backgroundColor: "rgba(0,0,0,0.02)" }}>
                  <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700 }}>Tail Number</th>
                  <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700 }}>Model</th>
                  <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAircrafts.map((a, index) => (
                  <tr
                    key={a.id}
                    style={{
                      backgroundColor: index % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)",
                      borderBottom: "1px solid rgba(0,0,0,0.05)",
                    }}
                  >
                    <td style={{ padding: "12px 16px" }}>{a.tail_number}</td>
                    <td style={{ padding: "12px 16px" }}>{a.model || "—"}</td>
                    <td style={{ padding: "12px 16px" }}>
                      <button
                        className="btn outline"
                        onClick={() => addLog(a.id)}
                        style={{ padding: "4px 10px", fontSize: 12, borderRadius: 4 }}
                      >
                        Add Log
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
