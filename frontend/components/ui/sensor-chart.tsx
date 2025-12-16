"use client";

import * as React from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { cn } from "../../lib/utils";

// Chart color palette matching Honeywell theme
const CHART_COLORS = {
  primary: "#C8102E", // Honeywell red
  secondary: "#2a9d8f", // Green
  tertiary: "#e9c46a", // Yellow
  quaternary: "#264653", // Dark blue
  quinary: "#f4a261", // Orange
};

const SENSOR_COLORS: Record<string, string> = {
  oil_temperature: "#C8102E",
  combustion_temperature: "#f4a261",
  ambient_temperature: "#2a9d8f",
  pressure: "#264653",
  rpm: "#e9c46a",
  vibration: "#9b59b6",
};

const SENSOR_LABELS: Record<string, string> = {
  oil_temperature: "Oil Temperature (°C)",
  combustion_temperature: "Combustion Temperature (°C)",
  ambient_temperature: "Ambient Temperature (°C)",
  pressure: "Pressure (PSI)",
  rpm: "RPM",
  vibration: "Vibration (mm/s)",
};

export interface SensorReading {
  timestamp: string;
  value: number;
}

export interface SensorData {
  id: number;
  type: string;
  readings: SensorReading[];
}

export interface ApuData {
  id: number;
  serial_number: string;
  sensors: SensorData[];
}

interface SensorChartProps {
  sensor: SensorData;
  className?: string;
}

export function SensorChart({ sensor, className }: SensorChartProps) {
  const color = SENSOR_COLORS[sensor.type] || CHART_COLORS.primary;
  const label = SENSOR_LABELS[sensor.type] || sensor.type;

  // Format data for recharts
  const chartData = sensor.readings.map((reading) => ({
    time: reading.timestamp
      ? new Date(reading.timestamp).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "",
    value: reading.value,
    fullTime: reading.timestamp,
  }));

  if (chartData.length === 0) {
    return (
      <div
        className={cn(
          "flex items-center justify-center h-[200px] text-gray-500",
          className
        )}
      >
        No data available
      </div>
    );
  }

  return (
    <div className={cn("w-full", className)}>
      <h4 className="text-sm font-medium mb-2" style={{ color }}>
        {label}
      </h4>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
          <XAxis
            dataKey="time"
            tick={{ fontSize: 10 }}
            stroke="rgba(0,0,0,0.5)"
          />
          <YAxis tick={{ fontSize: 10 }} stroke="rgba(0,0,0,0.5)" />
          <Tooltip
            contentStyle={{
              backgroundColor: "white",
              border: "1px solid #ccc",
              borderRadius: "8px",
            }}
            labelFormatter={(value: string, payload: Array<{ payload?: { fullTime?: string } }>) => {
              if (payload && payload[0]) {
                return `Time: ${payload[0].payload?.fullTime || value}`;
              }
              return `Time: ${value}`;
            }}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={{ r: 3, fill: color }}
            activeDot={{ r: 5, fill: color }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

interface ApuChartPanelProps {
  apu: ApuData;
  className?: string;
}

export function ApuChartPanel({ apu, className }: ApuChartPanelProps) {
  return (
    <div
      className={cn("card", className)}
      style={{ padding: "20px", marginBottom: "24px" }}
    >
      <div className="flex justify-between items-center mb-4">
        <div>
          <h3 className="text-lg font-bold">APU: {apu.serial_number}</h3>
          <p className="text-sm text-gray-500">ID: {apu.id}</p>
        </div>
        <div className="text-sm text-gray-500">
          {apu.sensors.length} sensor(s)
        </div>
      </div>

      {apu.sensors.length === 0 ? (
        <div className="text-center text-gray-500 py-8">
          No sensors found for this APU
        </div>
      ) : (
        <div className="grid gap-6">
          {apu.sensors.map((sensor) => (
            <SensorChart key={sensor.id} sensor={sensor} />
          ))}
        </div>
      )}
    </div>
  );
}

interface MultiSensorChartProps {
  sensors: SensorData[];
  title?: string;
  className?: string;
}

export function MultiSensorChart({
  sensors,
  title,
  className,
}: MultiSensorChartProps) {
  // Combine all sensor readings into a single dataset
  const allTimestamps = new Set<string>();
  sensors.forEach((sensor) => {
    sensor.readings.forEach((reading) => {
      if (reading.timestamp) {
        allTimestamps.add(reading.timestamp);
      }
    });
  });

  const sortedTimestamps = Array.from(allTimestamps).sort();

  const chartData = sortedTimestamps.map((timestamp) => {
    const dataPoint: Record<string, string | number> = {
      time: new Date(timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      fullTime: timestamp,
    };

    sensors.forEach((sensor) => {
      const reading = sensor.readings.find((r) => r.timestamp === timestamp);
      dataPoint[sensor.type] = reading?.value ?? 0;
    });

    return dataPoint;
  });

  if (chartData.length === 0) {
    return (
      <div
        className={cn(
          "flex items-center justify-center h-[300px] text-gray-500",
          className
        )}
      >
        No data available
      </div>
    );
  }

  return (
    <div className={cn("w-full", className)}>
      {title && <h4 className="text-lg font-semibold mb-4">{title}</h4>}
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
          <XAxis
            dataKey="time"
            tick={{ fontSize: 10 }}
            stroke="rgba(0,0,0,0.5)"
          />
          <YAxis tick={{ fontSize: 10 }} stroke="rgba(0,0,0,0.5)" />
          <Tooltip
            contentStyle={{
              backgroundColor: "white",
              border: "1px solid #ccc",
              borderRadius: "8px",
            }}
          />
          <Legend />
          {sensors.map((sensor) => (
            <Line
              key={sensor.id}
              type="monotone"
              dataKey={sensor.type}
              name={SENSOR_LABELS[sensor.type] || sensor.type}
              stroke={SENSOR_COLORS[sensor.type] || CHART_COLORS.primary}
              strokeWidth={2}
              dot={{ r: 2 }}
              activeDot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
