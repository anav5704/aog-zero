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
  switch (priority?.toUpperCase()) {
    case "CRITICAL":
      return "🚨";
    case "URGENT":
      return "⚠️";
    case "WARNING":
      return "⏰";
    case "MONITOR":
      return "👁️";
    case "NORMAL":
      return "✅";
    default:
      return "❓";
  }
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
      className={`rounded-xl shadow-lg p-5 transition-all duration-300 hover:shadow-xl border-l-4 ${priorityStyles.border} bg-white`}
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
          className={`px-2 py-1 rounded-full text-xs font-semibold ${getPriorityBadgeColor(
            priority
          )}`}
        >
          {getMaintenanceIcon(priority)} {priority}
        </span>
      </div>

      {/* Health Bar */}
      <div className="mb-3">
        <div className="flex justify-between items-center mb-1">
          <span className="text-sm font-medium text-gray-600">Health</span>
          <span className={`text-sm font-bold ${healthTextColor}`}>
            {health !== null ? `${health}%` : "N/A"}
          </span>
        </div>
        <div className={`w-full h-3 rounded-full ${healthBgColor}`}>
          <div
            className={`h-3 rounded-full transition-all duration-500 ${healthColor}`}
            style={{ width: `${health || 0}%` }}
          />
        </div>
      </div>

      {/* Days Until Maintenance */}
      <div className={`rounded-lg p-3 mb-3 ${priorityStyles.lightBg}`}>
        <div className="flex justify-between items-center">
          <div>
            <span className="text-sm font-medium text-gray-700">
              Maintenance Due
            </span>
            {urgencyScore !== null && urgencyScore !== undefined && (
              <span className="text-xs text-gray-500 ml-2">
                (Urgency: {urgencyScore})
              </span>
            )}
          </div>
          <span className={`text-xl font-bold ${priorityStyles.text}`}>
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
        <p className="text-xs text-gray-600 italic mb-3 line-clamp-2">
          {action}
        </p>
      )}

      {/* Flight Hours */}
      {aircraft.last_flight && (
        <div className="py-2 border-t border-gray-100 mb-3">
          <div className="flex justify-between text-xs text-gray-500">
            <span>Flight Hours</span>
            <span className="font-medium">
              {aircraft.last_flight.flight_hours?.toFixed(1)} hrs
            </span>
          </div>
        </div>
      )}

      {/* Action Buttons - Links to dashboard/[id]/logs and dashboard/[id]/sensors */}
      <div className="flex gap-2 pt-2 border-t border-gray-100">
        <Link
          href={`/dashboard/${aircraft.id}/logs`}
          className="flex-1 px-3 py-2 bg-blue-600 text-white text-center rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium flex items-center justify-center gap-1"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          View Logs
        </Link>
        <Link
          href={`/dashboard/${aircraft.id}/sensors`}
          className="flex-1 px-3 py-2 bg-green-600 text-white text-center rounded-lg hover:bg-green-700 transition-colors text-sm font-medium flex items-center justify-center gap-1"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
            />
          </svg>
          View Sensors
        </Link>
      </div>
    </div>
  );
}