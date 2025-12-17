"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

type Aircraft = {
  id: number;
  tail_number: string;
};

const sampleAircrafts: Aircraft[] = [
  { id: 1, tail_number: "N123AB" },
  { id: 2, tail_number: "N987XY" },
  { id: 3, tail_number: "N555ZZ" },
];

export default function CrudFlightPage() {
  const router = useRouter();
  const [aircrafts, setAircrafts] = useState<Aircraft[]>([]);
  const [loading, setLoading] = useState(true);

  // Create form states
  const [showCreateDropdown, setShowCreateDropdown] = useState(false);
  const [formTail, setFormTail] = useState("");
  const [formId, setFormId] = useState<number | "">("");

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
    const defaultId = Math.max(0, ...aircrafts.map((a) => a.id)) + 1;
    setFormId(defaultId);
    setFormTail("");
    setShowCreateDropdown(true);
  }

  async function confirmCreate() {
    if (!formTail.trim()) {
      toast.error("Please provide a tail number / name");
      return;
    }

    const payload: any = { tail_number: formTail.trim(), generate_sensors: true };
    if (formId !== "") payload.id = Number(formId);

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
        id: Number(formId) || Math.max(0, ...aircrafts.map((a) => a.id)) + 1,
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
    setFormId("");
  }

  function cancelCreate() {
    setShowCreateDropdown(false);
    setFormTail("");
    setFormId("");
  }

  function addLog(aircraftId: number) {
    router.push(`/dashboard/${aircraftId}/logs/create`);
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>Aircrafts</h1>
        <button
          className="btn"
          onClick={createAircraft}
          style={{ marginLeft: "auto", padding: "8px 16px", borderRadius: 6 }}
        >
          Create Plane
        </button>
      </div>

      {showCreateDropdown && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ marginTop: 0, marginBottom: 16 }}>New Aircraft</h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div>
              <label style={{ display: "block", fontSize: 12, opacity: 0.7, marginBottom: 4 }}>
                Tail Number
              </label>
              <input
                type="text"
                value={formTail}
                onChange={(e) => setFormTail(e.target.value)}
                placeholder="e.g. N123AB"
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid rgba(0,0,0,0.1)",
                  fontSize: 14,
                }}
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, opacity: 0.7, marginBottom: 4 }}>
                Aircraft ID (optional)
              </label>
              <input
                type="number"
                value={formId === "" ? "" : String(formId)}
                onChange={(e) => setFormId(e.target.value === "" ? "" : Number(e.target.value))}
                placeholder="Auto-generated"
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid rgba(0,0,0,0.1)",
                  fontSize: 14,
                }}
              />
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
        </div>
      </section>

      {loading ? (
        <div className="card">Loading aircrafts…</div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          {aircrafts.length === 0 ? (
            <div style={{ padding: 24, textAlign: "center", opacity: 0.7 }}>
              No aircrafts found.
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ backgroundColor: "rgba(0,0,0,0.02)" }}>
                  <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700 }}>ID</th>
                  <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700 }}>Tail Number</th>
                  <th style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {aircrafts.map((a, index) => (
                  <tr
                    key={a.id}
                    style={{
                      backgroundColor: index % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)",
                      borderBottom: "1px solid rgba(0,0,0,0.05)",
                    }}
                  >
                    <td style={{ padding: "12px 16px", fontFamily: "monospace" }}>{a.id}</td>
                    <td style={{ padding: "12px 16px" }}>{a.tail_number}</td>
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
