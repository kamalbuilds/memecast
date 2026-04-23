"use client";

import React, { useState, useEffect } from "react";

interface MintResponse {
  success: boolean;
  message: string;
  symbol?: string;
  txHash?: string;
  error?: string;
}

export function MintButton() {
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<MintResponse | null>(null);
  const [hasSigner, setHasSigner] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/agentic-mint")
      .then((r) => r.json())
      .then((d) => {
        setHasSigner(!!(d.hasSigner ?? d.signer));
      })
      .catch(() => setHasSigner(false));
  }, []);

  const handleMint = async () => {
    setIsLoading(true);
    setResponse(null);
    try {
      const res = await fetch("/api/agentic-mint", { method: "POST" });
      setResponse(await res.json());
    } catch (err) {
      setResponse({ success: false, message: "Mint failed", error: err instanceof Error ? err.message : "Unknown" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="frame">
      <div className="frame-head">
        <span>COIN OF THE HOUR</span>
        <span className={hasSigner ? "text-[#4ade80]" : "text-white/25"}>
          {hasSigner ? "READY" : "UNARMED"}
        </span>
      </div>
      <div className="frame-body space-y-3 py-4">
        <p className="text-xs text-white/50 leading-relaxed">
          Agentic mode auto-mints the hottest token of the hour to four.meme via signer key.
        </p>

        <button
          onClick={handleMint}
          disabled={isLoading || !hasSigner}
          className="w-full py-2.5 font-semibold text-sm text-black disabled:opacity-30 disabled:cursor-not-allowed transition"
          style={{ background: "#ffd24d" }}
        >
          {isLoading ? "MINTING…" : hasSigner ? "MINT NOW →" : "NO SIGNER"}
        </button>

        {!hasSigner && (
          <code className="block text-[10px] px-2 py-1 border border-[var(--line)] text-white/50">
            MEMECAST_SIGNER_PK=0x…
          </code>
        )}

        {response && (
          <div className={`text-xs p-2 border ${response.success
              ? "border-emerald-700/50 text-emerald-200 bg-emerald-950/30"
              : "border-red-800/50 text-red-200 bg-red-950/30"}`}>
            <p>{response.message}</p>
            {response.symbol && <p className="mt-1 mono">{response.symbol}</p>}
            {response.txHash && <p className="mt-1 mono break-all text-white/60">{response.txHash}</p>}
            {response.error && <p className="mt-1 text-red-300/80">{response.error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
