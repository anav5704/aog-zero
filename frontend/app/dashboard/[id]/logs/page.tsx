"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../../components/ui/table";
import { useAuth } from "../../../../components/AuthProvider";
import LoadingScreen from "../../../../components/LoadingScreen";

interface FlightLog {
  id: number;
  flight_hours: number | null;
  date_logged: string | null;
}

interface LogsApiResponse {
  aircraft_id: number;
  tail_number: string | null;
  model: string | null;
  logs: FlightLog[];
}

export default function LogsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const aircraftId = params.id as string;

  const [data, setData] = useState<LogsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [sortField, setSortField] = useState<"date_logged" | "flight_hours">(
    "date_logged"
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const base =
    (process.env.NEXT_PUBLIC_API_URL
      ? process.env.NEXT_PUBLIC_API_URL.replace(/\/+$/, "")
      : "") || "http://localhost:8000";

  // Protect route - redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  async function fetchLogs() {
    setLoading(true);

    const urls = [
      `${base}/aircrafts/${aircraftId}/logs`,
      `${base}/api/aircrafts/${aircraftId}/logs`,
    ];

    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) continue;
        const responseData: LogsApiResponse = await res.json();
        setData(responseData);
        setLoading(false);
        return;
      } catch {
        // try next URL
      }
    }

    // Fallback sample data if backend not available
    const sampleData: LogsApiResponse = {
      aircraft_id: parseInt(aircraftId) || 1,
      tail_number: "N123AB",
      model: "A320",
      logs: generateSampleLogs(15),
    };

    setData(sampleData);
    toast.error("Unable to reach backend – showing sample data.");
    setLoading(false);
  }

  useEffect(() => {
    if (user) {
      fetchLogs();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aircraftId, user]);

  // Sort logs
  const sortedLogs = data?.logs
    ? [...data.logs].sort((a, b) => {
        let aVal: number | string = 0;
        let bVal: number | string = 0;

        if (sortField === "date_logged") {
          aVal = a.date_logged || "";
          bVal = b.date_logged || "";
        } else {
          aVal = a.flight_hours || 0;
          bVal = b.flight_hours || 0;
        }

        if (sortOrder === "asc") {
          return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        } else {
          return aVal > bVal ? -1 : aVal < bVal ? 1 : 0;
        }
      })
    : [];

  const handleSort = (field: "date_logged" | "flight_hours") => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "—";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatFlightHours = (hours: number | null) => {
    if (hours === null || hours === undefined) return "—";
    return `${hours.toFixed(1)} hrs`;
  };

  // Calculate stats
  const totalLogs = sortedLogs.length;
  const totalFlightHours = sortedLogs.reduce(
    (sum, log) => sum + (log.flight_hours || 0),
    0
  );
  const avgFlightHours = totalLogs > 0 ? totalFlightHours / totalLogs : 0;

  // Export to Excel
  const exportToExcel = () => {
    // Prepare log data
    const logData = sortedLogs.map((log) => ({
      "Log ID": `LOG-${String(log.id).padStart(5, "0")}`,
      "Date Logged": log.date_logged ? formatDate(log.date_logged) : "—",
      "Flight Hours": log.flight_hours?.toFixed(1) || "—",
    }));

    // Prepare summary data
    const summaryData = [
      { Metric: "Total Logs", Value: totalLogs },
      { Metric: "Total Flight Hours", Value: totalFlightHours.toFixed(1) },
      { Metric: "Average Hours/Log", Value: avgFlightHours.toFixed(1) },
      { Metric: "Aircraft ID", Value: aircraftId },
      { Metric: "Model", Value: data?.model || "—" },
    ];

    // Create workbook with two sheets
    const wb = XLSX.utils.book_new();
    
    const logsSheet = XLSX.utils.json_to_sheet(logData);
    // Set column widths for logs sheet
    logsSheet["!cols"] = [
      { wch: 15 },  // Log ID
      { wch: 20 },  // Date Logged
      { wch: 15 },  // Flight Hours
    ];
    XLSX.utils.book_append_sheet(wb, logsSheet, "Flight Logs");
    
    const summarySheet = XLSX.utils.json_to_sheet(summaryData);
    // Set column widths for summary sheet
    summarySheet["!cols"] = [
      { wch: 20 },  // Metric
      { wch: 20 },  // Value
    ];
    XLSX.utils.book_append_sheet(wb, summarySheet, "Summary");

    // Download file
    XLSX.writeFile(wb, `flight_logs_aircraft_${aircraftId}.xlsx`);
    toast.success("Logs exported to Excel successfully!");
  };

  // Show loading screen while checking auth or loading data
  if (authLoading || loading) {
    return <LoadingScreen message="Loading flight logs..." />;
  }

  // Don't render anything if user is not authenticated (will redirect)
  if (!user) {
    return null;
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Flight Logs</h1>
        {data && sortedLogs.length > 0 && (
          <button
            onClick={exportToExcel}
            className="btn"
            style={{ padding: "8px 16px", borderRadius: 6 }}
          >
            Export to Excel
          </button>
        )}
      </div>

      {data?.model && (
        <p style={{ margin: 0, marginBottom: 16, opacity: 0.7 }}>
          Model: {data.model}
        </p>
      )}

      {/* Stats Cards */}
      {!loading && data && (
        <section className="stats-grid" style={{ marginBottom: 24 }}>
          <div className="card" style={{ textAlign: "center" }}>
            <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>
              Total Logs
            </div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>{totalLogs}</div>
          </div>
          <div className="card" style={{ textAlign: "center" }}>
            <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>
              Total Flight Hours
            </div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>
              {totalFlightHours.toFixed(1)}
            </div>
          </div>
          <div className="card" style={{ textAlign: "center" }}>
            <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>
              Avg Hours/Log
            </div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>
              {avgFlightHours.toFixed(1)}
            </div>
          </div>
        </section>
      )}

      <section style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ fontSize: 14, opacity: 0.8 }}>
            Flight Log History
          </div>
        </div>
      </section>

      {data && (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          {sortedLogs.length === 0 ? (
            <div style={{ padding: 24, textAlign: "center", opacity: 0.7 }}>
              No flight logs found for this aircraft.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow style={{ backgroundColor: "rgba(0,0,0,0.02)" }}>
                  <TableHead style={{ fontWeight: 700 }}>Log ID</TableHead>
                  <TableHead
                    style={{ fontWeight: 700, cursor: "pointer" }}
                    onClick={() => handleSort("date_logged")}
                  >
                    Date Logged{" "}
                    {sortField === "date_logged" &&
                      (sortOrder === "asc" ? "↑" : "↓")}
                  </TableHead>
                  <TableHead
                    style={{ fontWeight: 700, cursor: "pointer" }}
                    onClick={() => handleSort("flight_hours")}
                  >
                    Flight Hours{" "}
                    {sortField === "flight_hours" &&
                      (sortOrder === "asc" ? "↑" : "↓")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedLogs.map((log, index) => (
                  <TableRow
                    key={log.id}
                    style={{
                      backgroundColor:
                        index % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)",
                    }}
                  >
                    <TableCell style={{ fontFamily: "monospace" }}>
                      LOG-{String(log.id).padStart(5, "0")}
                    </TableCell>
                    <TableCell>{formatDate(log.date_logged)}</TableCell>
                    <TableCell>{formatFlightHours(log.flight_hours)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      )}
    </div>
  );
}

// Helper function to generate sample logs
function generateSampleLogs(count: number): FlightLog[] {
  const logs: FlightLog[] = [];
  const now = new Date();

  for (let i = 0; i < count; i++) {
    const daysAgo = Math.floor(Math.random() * 90); // Last 90 days
    const date = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
    const flightHours = 20 + Math.random() * 180; // 20-200 hours

    logs.push({
      id: i + 1,
      flight_hours: parseFloat(flightHours.toFixed(1)),
      date_logged: date.toISOString(),
    });
  }

  // Sort by date descending
  return logs.sort(
    (a, b) =>
      new Date(b.date_logged || 0).getTime() -
      new Date(a.date_logged || 0).getTime()
  );
}
