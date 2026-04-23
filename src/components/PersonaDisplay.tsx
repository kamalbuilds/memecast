"use client";

import React from "react";
import { useStateStream } from "./StateStream";

export function PersonaDisplay() {
  const { persona, isListening, tokens, segments } = useStateStream();
  const accent = persona?.color || "#ff3d85";
  const latest = segments[0];

  return (
    <div className="frame">
      <div className="frame-head">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${isListening ? "bg-red-500 pulse-dot" : "bg-white/20"}`} />
            <span className="text-[11px] tracking-[0.18em]">{isListening ? "ON AIR" : "OFFLINE"}</span>
          </div>
          <span className="text-white/20">|</span>
          <span className="mono text-[11px] text-white/40">CH.01 · BNB</span>
        </div>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="mono text-white/40">{tokens.length} <span className="text-white/25">tracked</span></span>
          <span className="mono text-white/40">{segments.length} <span className="text-white/25">segments</span></span>
        </div>
      </div>
      <div className="frame-body flex items-center gap-5 py-5">
        <div
          className="w-12 h-12 rounded-md flex items-center justify-center text-xl font-black shrink-0"
          style={{ background: accent, color: "#05060a" }}
        >
          {persona?.name?.charAt(0) || "·"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <div className="text-xl font-semibold tracking-tight">{persona?.name || "Loading"}</div>
            <div className="text-xs text-white/40 truncate">{persona?.tagline || ""}</div>
          </div>
          <div className="mt-1 text-[11px] mono text-white/40 truncate">
            {latest
              ? `Last broadcast ${new Date(latest.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · ${latest.topics.join(", ") || "freestyle"}`
              : "Awaiting first broadcast"}
          </div>
        </div>
        {isListening && (
          <div className="flex items-end gap-[3px] h-8 shrink-0">
            {[0,1,2,3,4,5,6].map((i) => (
              <span
                key={i}
                className="eq-bar w-[3px] rounded-full"
                style={{ background: accent, height: "100%", animationDelay: `${i * 0.12}s` }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
