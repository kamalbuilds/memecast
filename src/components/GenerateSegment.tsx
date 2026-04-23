"use client";

import React, { useState, useEffect } from "react";
import { useStateStream } from "./StateStream";

export function GenerateSegment() {
  const { persona } = useStateStream();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const go = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/segment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona: persona?.id ?? "degen" }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (res.status === 429 && data.retryAfter) setCooldown(data.retryAfter);
        throw new Error(data.error || `HTTP ${res.status}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  const disabled = loading || cooldown > 0;
  const label = loading
    ? "SYNTHESIZING · BITQUERY → LLM → ELEVENLABS"
    : cooldown > 0 ? `COOLDOWN ${cooldown}s` : "GENERATE SEGMENT →";

  return (
    <div>
      <button
        onClick={go}
        disabled={disabled}
        className="w-full py-2.5 px-4 mono text-[11px] tracking-widest font-semibold text-black disabled:opacity-40 disabled:cursor-not-allowed transition"
        style={{ background: loading
          ? "linear-gradient(90deg, #ff3d85, #7c5cff, #4de8ff, #7c5cff, #ff3d85)"
          : "#ff3d85" }}
      >
        {label}
      </button>
      {error && <p className="mt-2 text-xs text-red-400 mono">ERR · {error}</p>}
    </div>
  );
}
