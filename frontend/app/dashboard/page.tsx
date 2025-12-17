"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAuth } from "../../components/AuthProvider";
import AircraftCard, { Aircraft } from "../../components/AircraftCard";
import LoadingScreen from "../../components/LoadingScreen";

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
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [aircrafts, setAircrafts] = useState<Aircraft[]>([]);
  const [fleetSummary, setFleetSummary] = useState<FleetSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<"urgency-high" | "urgency-low" | "health-low" | "health-high" | "name">("urgency-high");
  const [filter, setFilter] = useState<"all" | "critical" | "urgent" | "warning" | "monitor" | "healthy">("all");

  // Protect route - redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (user) {
      fetchData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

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
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "An error occurred");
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

  const getHealthCategory = (health: number | null): "critical" | "urgent" | "warning" | "monitor" | "healthy" => {
    if (health === null) return "critical";
    if (health <= 20) return "critical";
    if (health <= 40) return "urgent";
    if (health <= 60) return "warning";
    if (health <= 80) return "monitor";
    return "healthy";
  };

  const filteredAircrafts = aircrafts.filter(ac => {
    if (filter === "all") return true;
    return getHealthCategory(ac.health) === filter;
  });

  const sortedAircrafts = [...filteredAircrafts].sort((a, b) => {
    switch (sortBy) {
      case "urgency-high":
        const urgencyAHigh = a.maintenance_schedule?.urgency_score || (100 - (a.health || 0));
        const urgencyBHigh = b.maintenance_schedule?.urgency_score || (100 - (b.health || 0));
        return urgencyBHigh - urgencyAHigh;
      case "urgency-low":
        const urgencyALow = a.maintenance_schedule?.urgency_score || (100 - (a.health || 0));
        const urgencyBLow = b.maintenance_schedule?.urgency_score || (100 - (b.health || 0));
        return urgencyALow - urgencyBLow;
      case "health-low":
        return (a.health || 0) - (b.health || 0);
      case "health-high":
        return (b.health || 0) - (a.health || 0);
      case "name":
        return (a.tail_number || "").localeCompare(b.tail_number || "");
      default:
        return 0;
    }
  });

  // Show loading screen while checking auth or loading data
  if (authLoading || loading) {
    return <LoadingScreen message="Loading fleet data..." />;
  }

  // Don't render anything if user is not authenticated (will redirect)
  if (!user) {
    return null;
  }

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <h1 className="page-title">Fleet Health Dashboard</h1>
      </div>

      <div className="max-w-7xl mx-auto">
        {/* Fleet Summary Cards */}
        {fleetSummary && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-4 mb-8">
            <div 
              className="card" 
              style={{ 
                textAlign: "center", 
                padding: 16, 
                cursor: "pointer",
                outline: filter === "all" ? "2px solid #3b82f6" : "none",
                outlineOffset: -2
              }}
              onClick={() => setFilter("all")}
            >
              <p className="text-3xl font-bold text-gray-800">{fleetSummary.total_aircraft}</p>
              <p className="text-sm text-gray-500">Total</p>
            </div>
            <div 
              className="card" 
              style={{ 
                textAlign: "center", 
                padding: 16, 
                cursor: "pointer",
                outline: filter === "critical" ? "2px solid #3b82f6" : "none",
                outlineOffset: -2
              }}
              onClick={() => setFilter("critical")}
            >
              <p className="text-3xl font-bold text-red-600">{fleetSummary.critical_count}</p>
              <p className="text-sm text-gray-500">Critical</p>
            </div>
            <div 
              className="card" 
              style={{ 
                textAlign: "center", 
                padding: 16, 
                cursor: "pointer",
                outline: filter === "urgent" ? "2px solid #3b82f6" : "none",
                outlineOffset: -2
              }}
              onClick={() => setFilter("urgent")}
            >
              <p className="text-3xl font-bold text-orange-600">{fleetSummary.urgent_count}</p>
              <p className="text-sm text-gray-500">Urgent</p>
            </div>
            <div 
              className="card" 
              style={{ 
                textAlign: "center", 
                padding: 16, 
                cursor: "pointer",
                outline: filter === "warning" ? "2px solid #3b82f6" : "none",
                outlineOffset: -2
              }}
              onClick={() => setFilter("warning")}
            >
              <p className="text-3xl font-bold text-yellow-600">{fleetSummary.warning_count}</p>
              <p className="text-sm text-gray-500">Warning</p>
            </div>
            <div 
              className="card" 
              style={{ 
                textAlign: "center", 
                padding: 16, 
                cursor: "pointer",
                outline: filter === "monitor" ? "2px solid #3b82f6" : "none",
                outlineOffset: -2
              }}
              onClick={() => setFilter("monitor")}
            >
              <p className="text-3xl font-bold text-blue-600">{fleetSummary.monitor_count}</p>
              <p className="text-sm text-gray-500">Monitor</p>
            </div>
            <div 
              className="card" 
              style={{ 
                textAlign: "center", 
                padding: 16, 
                cursor: "pointer",
                outline: filter === "healthy" ? "2px solid #3b82f6" : "none",
                outlineOffset: -2
              }}
              onClick={() => setFilter("healthy")}
            >
              <p className="text-3xl font-bold text-green-600">{fleetSummary.healthy_count}</p>
              <p className="text-sm text-gray-500">Healthy</p>
            </div>
            <div className="card" style={{ textAlign: "center", padding: 16 }}>
              <p className="text-3xl font-bold text-gray-700">{fleetSummary.fleet_health_average}%</p>
              <p className="text-sm text-gray-500">Avg Health</p>
            </div>
          </div>
        )}

        {/* Sort Controls */}
        <section style={{ marginBottom: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 14, opacity: 0.8 }}>
              {filter === "all" ? "Fleet Overview" : `${filter.charAt(0).toUpperCase() + filter.slice(1)} Aircraft`}
              <span style={{ marginLeft: 8 }}>({filteredAircrafts.length})</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 14, opacity: 0.7 }}>Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "urgency-high" | "urgency-low" | "health-low" | "health-high" | "name")}
                style={{ padding: "4px 8px", borderRadius: 6, border: "1px solid rgba(0,0,0,0.1)", fontSize: 14, background: "white" }}
              >
                <option value="urgency-high">Urgency (Highest First)</option>
                <option value="urgency-low">Urgency (Lowest First)</option>
                <option value="health-low">Health (Lowest First)</option>
                <option value="health-high">Health (Highest First)</option>
                <option value="name">Tail Number</option>
              </select>
            </div>
          </div>
        </section>

        {/* Aircraft Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sortedAircrafts.map((aircraft) => (
            <AircraftCard
              key={aircraft.id}
              aircraft={aircraft}
            />
          ))}
        </div>

        {filteredAircrafts.length === 0 && aircrafts.length > 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No {filter} aircraft found.</p>
            <button 
              onClick={() => setFilter("all")}
              className="mt-2 text-blue-600 hover:underline"
            >
              Show all aircraft
            </button>
          </div>
        )}

        {aircrafts.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">No aircraft found. Add some aircraft to get started.</p>
          </div>
        )}
      </div>
    </div>
  );
}
