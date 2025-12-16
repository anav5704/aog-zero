"use client";

export default function StatsCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="card">
      <div style={{ fontSize: 12, opacity: 0.8 }}>{title}</div>
      <div style={{ fontSize: 20, fontWeight: 700 }}>{value}</div>
    </div>
  );
}