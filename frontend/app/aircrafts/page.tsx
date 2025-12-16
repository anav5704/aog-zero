"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.css";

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
  const [aircrafts, setAircrafts] = useState<Aircraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  // local-only logs when backend is not available
  const [localLogs, setLocalLogs] = useState<Record<number, { summary: string; flight_hours?: number }[]>>({});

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
    setMessage(null);
  }

  async function confirmCreate() {
    if (!formTail.trim()) {
      setMessage("Please provide a tail number / name");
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
      setMessage(`Created plane ${synthetic.tail_number} (local). Sensors are generated on the backend.`);
    } else {
      setAircrafts((s) => [...s, created]);
      setMessage(`Created plane ${created.tail_number}. Sensors are generated on the backend.`);
    }

    setShowCreateDropdown(false);
    setFormTail("");
    setFormId("");
  }

  function cancelCreate() {
    setShowCreateDropdown(false);
    setFormTail("");
    setFormId("");
    setMessage(null);
  }

  async function addLog(aircraftId: number) {
    const summary = prompt("Enter log summary");
    if (summary === null) return; // cancelled
    const hoursRaw = prompt("Flight hours (optional, number)");
    const flight_hours = hoursRaw && !Number.isNaN(Number(hoursRaw)) ? Number(hoursRaw) : undefined;

    const payload = { summary, flight_hours };

    try {
      const res = await fetch(`${base}/aircrafts/${aircraftId}/logs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setMessage("Log added");
        // optionally refresh details if you have a detail view
        return;
      }
    } catch {
      // network error
    }

    // fallback: store locally so user sees it reflected
    setLocalLogs((prev) => {
      const copy = { ...prev };
      copy[aircraftId] = copy[aircraftId] ?? [];
      copy[aircraftId].push({ summary, flight_hours });
      return copy;
    });
    setMessage("Log saved locally (backend unavailable).");
  }

  function localLogCount(aircraftId: number) {
    return (localLogs[aircraftId] ?? []).length;
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Aircrafts</h1>
        <div className={styles.actions}>
          <button className={styles.btn} onClick={createAircraft}>Create plane</button>
        </div>
      </header>

      {message ? <div className={styles.message}>{message}</div> : null}

      {showCreateDropdown && (
        <section className={styles.card}>
          <h4 className={styles.cardTitle}>New Aircraft</h4>
          <div className={styles.formRow}>
            <div className={styles.formCol}>
              <label className={styles.label} htmlFor="tail">Aircraft ID</label>
              <input id="tail" className={styles.input} value={formTail} onChange={(e) => setFormTail(e.target.value)} />

              <label className={styles.label} htmlFor="aid">Aircraft List</label>
              <input
                id="aid"
                className={styles.input}
                type="number"
                value={formId === "" ? "" : String(formId)}
                onChange={(e) => setFormId(e.target.value === "" ? "" : Number(e.target.value))}
              />

              <p className={styles.note}>Sensors are generated randomly on the backend (no raw sensor payloads in the UI).</p>
            </div>

            <div className={styles.formActions}>
              <button className={styles.btn} onClick={confirmCreate}>Confirm Create</button>
              <button className={styles.btnOutline} onClick={cancelCreate}>Cancel</button>
            </div>
          </div>
        </section>
      )}

      <section className={styles.card}>
        <h3 className={styles.cardTitle}>Aircraft list</h3>

        {loading ? (
          <div className={styles.center}>Loading…</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>List</th>
                  <th>Aircraft ID</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {aircrafts.map((a) => (
                  <tr key={a.id}>
                    <td>{a.id}</td>
                    <td>{a.tail_number}</td>
                    <td>
                      <button
                        className={styles.smallBtn}
                        type="button"
                        aria-label={`Add log for ${a.tail_number}`}
                      >
                        Add log
                      </button>
                      {localLogCount(a.id) > 0 && (
                        <span className={styles.logBadge}>{localLogCount(a.id)}</span>
                      )}
                    </td>
                  </tr>
                ))}
                {aircrafts.length === 0 && (
                  <tr>
                    <td colSpan={3} className={styles.center}>No aircrafts found</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}