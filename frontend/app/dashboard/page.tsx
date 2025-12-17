"use client";

import { useEffect, useState } from "react";
import AircraftCard, { Aircraft } from "../../components/AircraftCard";

interface FleetSummary {
  total_aircraft: number;
  critical_count: number;
  urgent_count: number;
  warning_count: number;
  monitor_count: number;
  healthy_count: number;
  fleet_health_average: number;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function DashboardPage() {
  const [aircrafts, setAircrafts] = useState<Aircraft[]>([]);
  const [fleetSummary, setFleetSummary] = useState<FleetSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"urgency" | "health" | "name">("urgency");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);

      // Fetch aircraft list
      const aircraftRes = await fetch(`${API_URL}/api/aircrafts`);
      if (!aircraftRes.ok) throw new Error("Failed to fetch aircraft");
      const aircraftData = await aircraftRes.json();
      setAircrafts(aircraftData);

      // Calculate fleet summary from aircraft data
      const summary = calculateFleetSummary(aircraftData);
      setFleetSummary(summary);

      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const calculateFleetSummary = (aircraftData: Aircraft[]): FleetSummary => {
    let critical = 0, urgent = 0, warning = 0, monitor = 0, healthy = 0;
    let totalHealth = 0;
    let healthCount = 0;

    aircraftData.forEach(ac => {
      const health = ac.health;
      if (health !== null) {
        totalHealth += health;
        healthCount++;

        if (health <= 20) {
          critical++;
        } else if (health <= 40) {
          urgent++;
        } else if (health <= 60) {
          warning++;
        } else if (health <= 80) {
          monitor++;
        } else {
          healthy++;
        }
      }
    });

    return {
      total_aircraft: aircraftData.length,
      critical_count: critical,
      urgent_count: urgent,
      warning_count: warning,
      monitor_count: monitor,
      healthy_count: healthy,
      fleet_health_average: healthCount > 0 ? Math.round(totalHealth / healthCount) : 0,
    };
  };

  const sortedAircrafts = [...aircrafts].sort((a, b) => {
    switch (sortBy) {
      case "urgency":
        const urgencyA = a.maintenance_schedule?.urgency_score || (100 - (a.health || 0));
        const urgencyB = b.maintenance_schedule?.urgency_score || (100 - (b.health || 0));
        return urgencyB - urgencyA;
      case "health":
        return (a.health || 0) - (b.health || 0);
      case "name":
        return (a.tail_number || "").localeCompare(b.tail_number || "");
      default:
        return 0;
    }
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading fleet data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md">
          <h2 className="text-red-800 font-semibold mb-2">Error Loading Data</h2>
          <p className="text-red-600">{error}</p>
          <button
            onClick={fetchData}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Fleet Health Dashboard</h1>
              <p className="text-sm text-gray-500">APU Health Monitoring & Predictive Maintenance</p>
            </div>
            <button
              onClick={fetchData}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        {/* Fleet Summary Cards */}
        {fleetSummary && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-4 mb-8">
            <div className="bg-white rounded-lg shadow p-4 text-center">
              <p className="text-3xl font-bold text-gray-800">{fleetSummary.total_aircraft}</p>
              <p className="text-sm text-gray-500">Total</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4 text-center border-t-4 border-red-500">
              <p className="text-3xl font-bold text-red-600">{fleetSummary.critical_count}</p>
              <p className="text-sm text-gray-500">Critical</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4 text-center border-t-4 border-orange-500">
              <p className="text-3xl font-bold text-orange-600">{fleetSummary.urgent_count}</p>
              <p className="text-sm text-gray-500">Urgent</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4 text-center border-t-4 border-yellow-500">
              <p className="text-3xl font-bold text-yellow-600">{fleetSummary.warning_count}</p>
              <p className="text-sm text-gray-500">Warning</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4 text-center border-t-4 border-blue-500">
              <p className="text-3xl font-bold text-blue-600">{fleetSummary.monitor_count}</p>
              <p className="text-sm text-gray-500">Monitor</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4 text-center border-t-4 border-green-500">
              <p className="text-3xl font-bold text-green-600">{fleetSummary.healthy_count}</p>
              <p className="text-sm text-gray-500">Healthy</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4 text-center border-t-4 border-gray-400">
              <p className="text-3xl font-bold text-gray-700">{fleetSummary.fleet_health_average}%</p>
              <p className="text-sm text-gray-500">Avg Health</p>
            </div>
          </div>
        )}

        {/* Sort Controls */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-gray-800">Fleet Overview</h2>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "urgency" | "health" | "name")}
              className="px-3 py-1 border rounded-lg text-sm bg-white"
            >
              <option value="urgency">Urgency (Most Urgent First)</option>
              <option value="health">Health (Lowest First)</option>
              <option value="name">Tail Number</option>
            </select>
          </div>
        </div>

        {/* Aircraft Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedAircrafts.map((aircraft) => (
            <AircraftCard
              key={aircraft.id}
              aircraft={aircraft}
            />
          ))}
        </div>

        {aircrafts.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No aircraft found. Add some aircraft to get started.</p>
          </div>
        )}
      </main>
    </div>
  );
}
