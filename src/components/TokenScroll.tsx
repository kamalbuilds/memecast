"use client";

import React from "react";
import { useStateStream } from "./StateStream";

function fmtUsd(n?: number) {
  if (n == null) return "—";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${n.toFixed(0)}`;
}

function fmtPx(n?: number) {
  if (n == null) return "—";
  if (n >= 1) return n.toFixed(4);
  if (n >= 0.001) return n.toFixed(6);
  return n.toExponential(2);
}

export function TokenScroll() {
  const { tokens } = useStateStream();

  if (tokens.length === 0) {
    return (
      <div className="px-4 py-10 text-center mono text-[11px] text-white/30 tracking-widest">
        SCANNING FOUR.MEME · BITQUERY STREAM
      </div>
    );
  }

  const rows = tokens.slice(0, 12);

  return (
    <div className="overflow-x-auto scroll-thin">
      <table className="w-full text-[12px] mono">
        <thead>
          <tr className="text-[10px] uppercase tracking-widest text-white/30">
            <th className="text-left px-4 py-2 font-normal">Ticker</th>
            <th className="text-right px-3 py-2 font-normal">Bond</th>
            <th className="text-right px-3 py-2 font-normal">Buyers</th>
            <th className="text-right px-3 py-2 font-normal">Age</th>
            <th className="text-right px-3 py-2 font-normal">Px</th>
            <th className="text-right px-4 py-2 font-normal">Vol</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const hot = t.bondingCurvePct >= 80;
            return (
              <tr
                key={t.address}
                className="border-t border-[var(--line-soft)] hover:bg-white/[0.02] transition"
              >
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-sans font-semibold text-white">${t.symbol}</span>
                    {hot && (
                      <span className="text-[9px] px-1 py-px rounded-sm bg-[#ff3d85]/15 text-[#ff3d85] tracking-wider">
                        HOT
                      </span>
                    )}
                    <span className="text-[11px] text-white/30 truncate max-w-[160px] font-sans">
                      {t.name}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <div className="inline-flex items-center gap-2 justify-end">
                    <div className="w-14 h-1 bg-white/5 rounded-sm overflow-hidden">
                      <div
                        className="h-full"
                        style={{
                          width: `${Math.min(100, t.bondingCurvePct)}%`,
                          background: hot ? "#ff3d85" : "#7c5cff",
                        }}
                      />
                    </div>
                    <span className="tabular-nums text-white/80 w-8 text-right">
                      {t.bondingCurvePct.toFixed(0)}%
                    </span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-sky-300">{t.buyers24h}</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-emerald-300">{t.ageMinutes}m</td>
                <td className="px-3 py-2.5 text-right tabular-nums text-white/70">{fmtPx(t.priceUsd)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-white/70">{fmtUsd(t.volumeUsd)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
