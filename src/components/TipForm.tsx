"use client";

import React, { useState } from "react";
import { useStateStream } from "./StateStream";

export function TipForm() {
  const { tipRecipient, chainId } = useStateStream();
  const [senderAddress, setSenderAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<{ success: boolean; message: string; verified?: boolean; txHash?: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderAddress || !amount || !message) return;
    setIsLoading(true);
    setResponse(null);
    try {
      const res = await fetch("/api/tip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: senderAddress, amount: parseFloat(amount), message }),
      });
      const data = await res.json();
      setResponse(data);
      if (data.success) { setAmount(""); setMessage(""); }
    } catch (err) {
      setResponse({ success: false, message: err instanceof Error ? err.message : "Failed" });
    } finally {
      setIsLoading(false);
    }
  };

  const input =
    "w-full px-2.5 py-2 bg-black/40 border border-[var(--line)] text-sm text-white placeholder-white/25 focus:outline-none focus:border-[#7c5cff] transition font-mono";

  if (!tipRecipient) {
    return (
      <div className="frame">
        <div className="frame-head">
          <span>TIP &amp; SHOUTOUT</span>
          <span className="text-white/25">OFFLINE</span>
        </div>
        <div className="frame-body py-6 text-center space-y-2">
          <p className="text-xs text-white/50">Set recipient address to accept tips.</p>
          <code className="inline-block text-[10px] px-2 py-1 border border-[var(--line)] text-white/60">
            MEMECAST_TIP_RECIPIENT=0x…
          </code>
        </div>
      </div>
    );
  }

  return (
    <div className="frame">
      <div className="frame-head">
        <span>TIP &amp; SHOUTOUT</span>
        <span className="text-white/30 mono">BNB · CH {chainId}</span>
      </div>
      <div className="frame-body space-y-3 py-4">
        <form onSubmit={handleSubmit} className="space-y-2.5">
          <input type="text" placeholder="your wallet 0x…" value={senderAddress}
                 onChange={(e) => setSenderAddress(e.target.value)} className={input} />
          <input type="number" step="0.0001" placeholder="amount in BNB" value={amount}
                 onChange={(e) => setAmount(e.target.value)} className={input} />
          <textarea placeholder="shout out my bags…" value={message}
                    onChange={(e) => setMessage(e.target.value)} rows={2} maxLength={140}
                    className={input + " resize-none"} />
          <button type="submit" disabled={isLoading}
                  className="w-full py-2 font-semibold text-sm text-black disabled:opacity-40 transition"
                  style={{ background: "#4de8ff" }}>
            {isLoading ? "SUBMITTING…" : "SEND TIP →"}
          </button>
        </form>

        {response && (
          <div className={`text-xs p-2 border ${response.success
              ? "border-emerald-700/50 text-emerald-200 bg-emerald-950/30"
              : "border-red-800/50 text-red-200 bg-red-950/30"}`}>
            <p>{response.message}</p>
            {response.verified && <p className="mt-1 mono text-emerald-300">✓ on-chain verified</p>}
            {response.txHash && <p className="mt-1 mono break-all text-white/60">{response.txHash}</p>}
          </div>
        )}

        <div className="text-[10px] mono text-white/30 pt-2 border-t border-[var(--line-soft)]">
          → {tipRecipient.slice(0, 8)}…{tipRecipient.slice(-6)}
        </div>
      </div>
    </div>
  );
}
