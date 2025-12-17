"use client";

import React from "react";
import Link from "next/link";

interface MaintenanceSchedule {
  health_score: number | null;
  health_status: string;
  days_until_maintenance: number | null;
  original_days: number | null;
  priority: string;
  urgency_score: number | null;
  action: string;
  color: string;
  scheduled_date: string | null;
  flight_hours?: number | null;
  flight_hours_factor?: number | null;
  flight_hours_adjustment_reason?: string | null;
}

interface LastFlight {
  flight_number: string;
  origin: string | null;
  destination: string | null;
  departure_time: string;
  arrival_time: string;
  duration_minutes: number | null;
  flight_hours: number;
}

export interface Aircraft {
  id: number;
  tail_number: string;
  model: string;
  health: number | null;
  last_flight: LastFlight | null;
  maintenance_schedule?: MaintenanceSchedule;
}

interface AircraftCardProps {
  aircraft: Aircraft;
}

const getHealthColor = (health: number | null): string => {
  if (health === null) return "bg-gray-400";
  if (health >= 80) return "bg-green-500";
  if (health >= 60) return "bg-blue-500";
  if (health >= 40) return "bg-yellow-500";
  if (health >= 20) return "bg-orange-500";
  return "bg-red-500";
};

const getHealthBgColor = (health: number | null): string => {
  if (health === null) return "bg-gray-200";
  if (health >= 80) return "bg-green-100";
  if (health >= 60) return "bg-blue-100";
  if (health >= 40) return "bg-yellow-100";
  if (health >= 20) return "bg-orange-100";
  return "bg-red-100";
};

const getHealthTextColor = (health: number | null): string => {
  if (health === null) return "text-gray-400";
  if (health >= 80) return "text-green-600";
  if (health >= 60) return "text-blue-600";
  if (health >= 40) return "text-yellow-600";
  if (health >= 20) return "text-orange-600";
  return "text-red-600";
};

const getPriorityStyles = (priority: string): {
  bg: string;
  text: string;
  border: string;
  lightBg: string;
} => {
  switch (priority?.toUpperCase()) {
    case "CRITICAL":
      return {
        bg: "bg-red-600",
        text: "text-red-700",
        border: "border-red-500",
        lightBg: "bg-red-50",
      };
    case "URGENT":
      return {
        bg: "bg-orange-500",
        text: "text-orange-700",
        border: "border-orange-500",
        lightBg: "bg-orange-50",
      };
    case "WARNING":
      return {
        bg: "bg-yellow-500",
        text: "text-yellow-700",
        border: "border-yellow-500",
        lightBg: "bg-yellow-50",
      };
    case "MONITOR":
      return {
        bg: "bg-blue-500",
        text: "text-blue-700",
        border: "border-blue-500",
        lightBg: "bg-blue-50",
      };
    case "NORMAL":
      return {
        bg: "bg-green-500",
        text: "text-green-700",
        border: "border-green-500",
        lightBg: "bg-green-50",
      };
    default:
      return {
        bg: "bg-gray-400",
        text: "text-gray-700",
        border: "border-gray-400",
        lightBg: "bg-gray-50",
      };
  }
};

const getPriorityBadgeColor = (priority: string): string => {
  switch (priority?.toUpperCase()) {
    case "CRITICAL":
      return "bg-red-600 text-white";
    case "URGENT":
      return "bg-orange-500 text-white";
    case "WARNING":
      return "bg-yellow-500 text-black";
    case "MONITOR":
      return "bg-blue-500 text-white";
    case "NORMAL":
      return "bg-green-500 text-white";
    default:
      return "bg-gray-400 text-white";
  }
};

const getMaintenanceIcon = (priority: string): string => {
  return "";
};

const formatDaysUntilMaintenance = (days: number | null | undefined): string => {
  if (days === null || days === undefined) return "Unknown";
  if (days === 0) return "Immediate";
  if (days === 1) return "1 day";
  return `${days} days`;
};

export default function AircraftCard({ aircraft }: AircraftCardProps) {
  const { health, maintenance_schedule } = aircraft;
  const healthColor = getHealthColor(health);
  const healthBgColor = getHealthBgColor(health);
  const healthTextColor = getHealthTextColor(health);

  const priority = maintenance_schedule?.priority || "UNKNOWN";
  const daysUntil = maintenance_schedule?.days_until_maintenance;
  const urgencyScore = maintenance_schedule?.urgency_score;
  const scheduledDate = maintenance_schedule?.scheduled_date;
  const action = maintenance_schedule?.action;
  const priorityStyles = getPriorityStyles(priority);

  return (
    <div
      className="rounded-xl shadow-lg p-5 transition-all duration-300 hover:shadow-xl bg-white"
    >
      {/* Header */}
      <div className="flex justify-between items-start mb-3">
        <div>
          <h3 className="text-lg font-bold text-gray-800">
            {aircraft.tail_number}
          </h3>
          <p className="text-sm text-gray-500">{aircraft.model}</p>
        </div>
        <span
          className={`w-3 h-3 rounded-full ${priorityStyles.bg}`}
          title={priority}
        />
      </div>

      {/* Health Bar */}
      <div className="mb-4">
        <div className="flex justify-between items-center mb-1">
          <span className="text-sm font-medium text-gray-600">Health</span>
          <span className={`text-sm font-bold ${healthTextColor}`}>
            {health !== null ? `${health}%` : "N/A"}
          </span>
        </div>
        <div className={`w-full h-2 rounded-full ${healthBgColor}`}>
          <div
            className={`h-2 rounded-full transition-all duration-500 ${healthColor}`}
            style={{ width: `${health || 0}%` }}
          />
        </div>
      </div>

      {/* Days Until Maintenance */}
      <div className="mb-4">
        <div className="flex justify-between items-center">
          <span className="text-sm font-medium text-gray-600">Maintenance Due</span>
          <span className="text-sm font-bold text-gray-800">
            {formatDaysUntilMaintenance(daysUntil)}
          </span>
        </div>
        {scheduledDate && (
          <p className="text-xs text-gray-500 mt-1">
            Scheduled:{" "}
            {new Date(scheduledDate).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        )}
      </div>

      {/* Action Recommendation */}
      {action && (
        <p className="text-xs text-gray-500 mb-4 line-clamp-2">
          {action}
        </p>
      )}

      {/* Action Buttons - Links to dashboard/[id]/logs and dashboard/[id]/sensors */}
      <div style={{ display: "flex", gap: 8, paddingTop: 8, borderTop: "1px solid rgba(0,0,0,0.05)" }}>
        <Link
          href={`/dashboard/${aircraft.id}/logs`}
          className="btn"
          style={{ flex: 1, padding: "8px 12px", fontSize: 12, borderRadius: 6, textAlign: "center", textDecoration: "none" }}
        >
          View Logs
        </Link>
        <Link
          href={`/dashboard/${aircraft.id}/sensors`}
          className="btn outline"
          style={{ flex: 1, padding: "8px 12px", fontSize: 12, borderRadius: 6, textAlign: "center", textDecoration: "none" }}
        >
          View Sensors
        </Link>
      </div>
    </div>
  );
}