"use client";

import { useState, useEffect } from "react";

export default function Home() {
  const [message, setMessage] = useState("");

  useEffect(() => {
    const fetchMessage = async () => {
      try {
        const res = await fetch("http://localhost:8000");
        if (!res.ok) {
          console.error("Failed to fetch message:", res.statusText);
          return;
        }
        const data = await res.json();
        setMessage(data.message);
      } catch (err) {
        console.error("Error fetching message:", err);
      }
    };
    fetchMessage();
  }, []);

  return <h1>{message}</h1>;
}
