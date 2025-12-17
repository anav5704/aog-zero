"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ApuChartPanel,
  ApuData,
} from "../../../../components/ui/sensor-chart";
import { useAuth } from "../../../../components/AuthProvider";
import LoadingScreen from "../../../../components/LoadingScreen";

interface SensorApiResponse {
  aircraft_id: number;
  tail_number: string | null;
  model: string | null;
  apus: ApuData[];
}

export default function SensorsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const aircraftId = params.id as string;

  const [data, setData] = useState<SensorApiResponse | null>(null);
  const [importedData, setImportedData] = useState<ApuData[]>([]);
  const [loading, setLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  async function fetchSensorData() {
    setLoading(true);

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
    toast.error("Unable to reach backend – showing sample data.");
    setLoading(false);
  }

  useEffect(() => {
    if (user) {
      fetchSensorData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aircraftId, user]);

  // Export all sensor readings to CSV
  const exportToCSV = () => {
    if (!data || data.apus.length === 0) {
      toast.error("No sensor data to export");
      return;
    }

    // Collect all readings with their sensor types
    const allReadings: { timestamp: string; sensorType: string; value: number; apuSerial: string }[] = [];

    // Collect from main data
    data.apus.forEach((apu) => {
      apu.sensors.forEach((sensor) => {
        sensor.readings.forEach((reading) => {
          allReadings.push({
            timestamp: reading.timestamp,
            sensorType: sensor.type,
            value: reading.value,
            apuSerial: apu.serial_number,
          });
        });
      });
    });

    // Collect from imported data
    importedData.forEach((apu) => {
      apu.sensors.forEach((sensor) => {
        sensor.readings.forEach((reading) => {
          allReadings.push({
            timestamp: reading.timestamp,
            sensorType: sensor.type,
            value: reading.value,
            apuSerial: apu.serial_number,
          });
        });
      });
    });

    // Get unique sensor types for columns
    const sensorTypes = [...new Set(allReadings.map((r) => r.sensorType))].sort();

    // Group readings by timestamp
    const timestampMap = new Map<string, Map<string, number>>();
    allReadings.forEach((reading) => {
      if (!timestampMap.has(reading.timestamp)) {
        timestampMap.set(reading.timestamp, new Map());
      }
      timestampMap.get(reading.timestamp)!.set(reading.sensorType, reading.value);
    });

    // Sort timestamps
    const sortedTimestamps = [...timestampMap.keys()].sort();

    // Build CSV
    const rows: string[] = [];
    rows.push(["timestamp", ...sensorTypes].join(","));

    sortedTimestamps.forEach((timestamp) => {
      const values = timestampMap.get(timestamp)!;
      const row = [
        `"${timestamp}"`,
        ...sensorTypes.map((type) => values.has(type) ? values.get(type)!.toString() : ""),
      ];
      rows.push(row.join(","));
    });

    const csvContent = rows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sensor_data_aircraft_${aircraftId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Sensor data exported to CSV successfully!");
  };

  // Import CSV and add readings
  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text.split("\n").filter((line) => line.trim());
        
        if (lines.length < 2) {
          toast.error("CSV file is empty or has no data rows");
          return;
        }

        // Parse CSV values (handle quoted strings)
        const parseCSVLine = (line: string): string[] => {
          const result: string[] = [];
          let current = "";
          let inQuotes = false;
          
          for (const char of line) {
            if (char === '"') {
              inQuotes = !inQuotes;
            } else if (char === "," && !inQuotes) {
              result.push(current.trim());
              current = "";
            } else {
              current += char;
            }
          }
          result.push(current.trim());
          return result;
        };

        // Parse header to get sensor types (columns after timestamp)
        const headerCols = parseCSVLine(lines[0]);
        if (headerCols.length < 2 || headerCols[0].toLowerCase() !== "timestamp") {
          toast.error("CSV must have 'timestamp' as first column, followed by sensor type columns");
          return;
        }

        const sensorTypes = headerCols.slice(1); // All columns after timestamp are sensor types

        // Group readings by sensor type
        const sensorMap = new Map<string, { id: number; type: string; readings: { timestamp: string; value: number }[] }>();
        let importedCount = 0;

        sensorTypes.forEach((type, idx) => {
          sensorMap.set(type, {
            id: 2000 + idx,
            type: type,
            readings: [],
          });
        });

        // Parse data rows
        for (let i = 1; i < lines.length; i++) {
          const values = parseCSVLine(lines[i]);
          if (values.length < 2) continue;

          const timestamp = values[0];
          if (!timestamp) continue;

          // Each column after timestamp is a sensor value
          for (let j = 1; j < values.length && j <= sensorTypes.length; j++) {
            const valueStr = values[j];
            if (!valueStr) continue;

            const value = parseFloat(valueStr);
            if (isNaN(value)) continue;

            const sensorType = sensorTypes[j - 1];
            sensorMap.get(sensorType)!.readings.push({ timestamp, value });
            importedCount++;
          }
        }

        // Filter out sensors with no readings
        const sensorsWithData = Array.from(sensorMap.values()).filter((s) => s.readings.length > 0);

        if (sensorsWithData.length === 0) {
          toast.error("No valid sensor data found in CSV");
          return;
        }

        // Collect all existing timestamps from main data and imported data to check for conflicts
        const existingTimestamps = new Set<string>();
        
        // From main data
        if (data) {
          data.apus.forEach((apu) => {
            apu.sensors.forEach((sensor) => {
              sensor.readings.forEach((reading) => {
                existingTimestamps.add(`${sensor.type}-${reading.timestamp}`);
              });
            });
          });
        }
        
        // From already imported data
        importedData.forEach((apu) => {
          apu.sensors.forEach((sensor) => {
            sensor.readings.forEach((reading) => {
              existingTimestamps.add(`${sensor.type}-${reading.timestamp}`);
            });
          });
        });

        // Filter out conflicting readings and count
        let conflictCount = 0;
        let addedCount = 0;
        
        const filteredSensors = sensorsWithData.map((sensor) => {
          const nonConflictingReadings = sensor.readings.filter((reading) => {
            const key = `${sensor.type}-${reading.timestamp}`;
            if (existingTimestamps.has(key)) {
              conflictCount++;
              return false;
            }
            addedCount++;
            return true;
          });
          return { ...sensor, readings: nonConflictingReadings };
        }).filter((s) => s.readings.length > 0);

        if (filteredSensors.length === 0) {
          toast.error(`All ${conflictCount} readings conflict with existing data`);
          return;
        }

        // Create APU data for imported sensors
        const newApuData: ApuData = {
          id: Date.now(),
          serial_number: `Imported Dataset`,
          sensors: filteredSensors,
        };

        setImportedData((prev) => [...prev, newApuData]);
        
        if (conflictCount > 0) {
          toast.success(`Imported ${addedCount} readings (${conflictCount} duplicates skipped)`);
        } else {
          toast.success(`Imported ${addedCount} readings for ${filteredSensors.length} sensor type(s)`);
        }
      } catch (err) {
        toast.error("Failed to parse CSV file");
        console.error(err);
      }
    };

    reader.readAsText(file);
    // Reset input so same file can be imported again
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const clearImportedData = () => {
    setImportedData([]);
    toast.success("Imported data cleared");
  };

  // Show loading screen while checking auth or loading data
  if (authLoading || loading) {
    return <LoadingScreen message="Loading sensor data..." />;
  }

  // Don't render anything if user is not authenticated (will redirect)
  if (!user) {
    return null;
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Sensor Data</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            type="file"
            accept=".csv"
            ref={fileInputRef}
            onChange={handleFileImport}
            style={{ display: "none" }}
          />
          <button
            className="btn outline"
            onClick={() => fileInputRef.current?.click()}
            style={{ padding: "8px 16px", borderRadius: 6 }}
          >
            Import CSV
          </button>
          <button
            className="btn"
            onClick={exportToCSV}
            style={{ padding: "8px 16px", borderRadius: 6 }}
          >
            Export CSV
          </button>
        </div>
      </div>
      {data?.model && (
        <p style={{ margin: 0, marginBottom: 24, opacity: 0.7 }}>
          Model: {data.model}
        </p>
      )}

      <section style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ fontSize: 14, opacity: 0.8 }}>APU Sensor Overview</div>
        </div>
      </section>

      {data && (
        <>
          {data.apus.length === 0 && importedData.length === 0 ? (
            <div className="card">No APUs found for this aircraft.</div>
          ) : (
            <>
              {data.apus.map((apu) => <ApuChartPanel key={apu.id} apu={apu} />)}
              
              {importedData.length > 0 && (
                <>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 32, marginBottom: 16 }}>
                    <h2 style={{ margin: 0, fontSize: 18 }}>Imported Data</h2>
                    <button
                      className="btn outline"
                      onClick={clearImportedData}
                      style={{ padding: "6px 12px", borderRadius: 6, fontSize: 12 }}
                    >
                      Clear Imported
                    </button>
                  </div>
                  {importedData.map((apu) => <ApuChartPanel key={`imported-${apu.id}`} apu={apu} />)}
                </>
              )}
            </>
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
