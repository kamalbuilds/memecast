"use client";

import React, { useMemo } from "react";
import { StateStreamProvider, useStateStream } from "@/components/StateStream";
import { PersonaDisplay } from "@/components/PersonaDisplay";
import { TokenScroll } from "@/components/TokenScroll";
import { AudioPlayer } from "@/components/AudioPlayer";
import { TipForm } from "@/components/TipForm";
import { MintButton } from "@/components/MintButton";
import { GenerateSegment } from "@/components/GenerateSegment";

function Ticker() {
  const { tokens } = useStateStream();
  if (tokens.length === 0) return null;
  const items = tokens.slice(0, 14);
  const track = [...items, ...items];
  return (
    <div className="overflow-hidden border-y border-[var(--line)] bg-black/40">
      <div className="flex ticker-track whitespace-nowrap py-2">
        {track.map((t, i) => (
          <span key={`${t.address}-${i}`} className="mono text-[11px] px-5 text-white/60">
            <span className="text-white">${t.symbol}</span>
            <span className="mx-1.5 text-white/25">·</span>
            <span className="text-[#4de8ff]">{t.bondingCurvePct.toFixed(0)}%</span>
            <span className="mx-1.5 text-white/25">·</span>
            <span className="text-emerald-300">{t.buyers24h} buyers</span>
            <span className="mx-1.5 text-white/25">·</span>
            <span className="text-white/40">{t.ageMinutes}m</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Dashboard() {
  const { segments, tips, persona } = useStateStream();
  const accent = persona?.color || "#ff3d85";

  const uniqueSegments = useMemo(() => {
    const seen = new Set<string>();
    return segments.filter((s) => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }, [segments]);

  const latest = uniqueSegments[0];
  const replay = uniqueSegments.slice(1, 6);

  const uniqueTips = useMemo(() => {
    const seen = new Set<string>();
    return tips.filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
  }, [tips]);

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--line)] bg-black/30">
        <div className="max-w-[1400px] mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 flex items-center justify-center font-black text-black"
                   style={{ background: "linear-gradient(135deg,#ff3d85,#7c5cff,#4de8ff)" }}>
                M
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-bold tracking-tight text-gradient">MEMECAST</span>
                <span className="mono text-[10px] text-white/30 tracking-widest">v0.1 · BNB</span>
              </div>
            </div>
            <span className="hidden md:inline-flex kbd">AI RADIO · FOUR.MEME</span>
          </div>
          <div className="flex items-center gap-3 mono text-[11px] text-white/40">
            <span>{new Date().toLocaleDateString(undefined, { day: "2-digit", month: "short" })}</span>
            <a href="https://four.meme" target="_blank" rel="noreferrer"
               className="hover:text-white transition">FOUR.MEME ↗</a>
          </div>
        </div>
      </header>

      <Ticker />

      <main className="max-w-[1400px] mx-auto px-6 py-5 space-y-5">
        <PersonaDisplay />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            {/* Now Playing */}
            <div className="frame">
              <div className="frame-head">
                <span>NOW PLAYING</span>
                {latest ? (
                  <span className="mono text-white/40">
                    {new Date(latest.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    <span className="mx-2 text-white/20">·</span>
                    <span className="text-white/60">{latest.persona}</span>
                  </span>
                ) : (
                  <span className="text-white/30">IDLE</span>
                )}
              </div>
              <div className="frame-body space-y-4 py-5">
                {latest ? (
                  <>
                    <AudioPlayer
                      audioUrl={latest.audioUrl}
                      speakerName={persona?.name || latest.persona}
                      topics={latest.topics}
                      accent={accent}
                    />
                    <div className="rounded-sm bg-black/40 border border-[var(--line-soft)] p-4 max-h-48 overflow-y-auto scroll-thin">
                      <div className="text-[10px] mono uppercase tracking-widest text-white/30 mb-2">TRANSCRIPT</div>
                      <p className="text-sm leading-relaxed text-white/80 whitespace-pre-wrap">
                        {latest.transcript}
                      </p>
                    </div>
                    {latest.tokens && latest.tokens.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {latest.tokens.slice(0, 10).map((t) => (
                          <span key={t.address}
                                className="mono text-[11px] px-2 py-0.5 border border-[var(--line)] text-white/70">
                            ${t.symbol} <span className="text-white/30">{t.bondingCurvePct.toFixed(0)}%</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-8 text-center mono text-[11px] text-white/30 tracking-widest">
                    NO ACTIVE BROADCAST · GENERATE FIRST SEGMENT
                  </div>
                )}
                <div className="hair pt-4">
                  <GenerateSegment />
                </div>
              </div>
            </div>

            {/* Hot launches */}
            <div className="frame">
              <div className="frame-head">
                <span>FOUR.MEME LAUNCHES</span>
                <span className="mono text-white/40">BITQUERY · LIVE</span>
              </div>
              <TokenScroll />
            </div>

            {/* Replay */}
            {replay.length > 0 && (
              <div className="frame">
                <div className="frame-head">
                  <span>REPLAY QUEUE</span>
                  <span className="mono text-white/40">{replay.length}</span>
                </div>
                <div className="row-divide">
                  {replay.map((s) => (
                    <div key={s.id} className="flex items-center gap-4 px-4 py-3">
                      <div className="mono text-[11px] text-white/40 w-16 shrink-0">
                        {new Date(s.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs text-white/80 mono mb-0.5">
                          <span className="text-white/50">[{s.persona}]</span>{" "}
                          {s.tokens?.[0] ? `$${s.tokens[0].symbol}` : "freestyle"}
                        </div>
                        <div className="text-[11px] text-white/40 truncate">{s.transcript}</div>
                      </div>
                      <div className="w-64 shrink-0">
                        <AudioPlayer
                          audioUrl={s.audioUrl}
                          speakerName={s.persona}
                          topics={s.topics}
                          accent={accent}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-5">
            <MintButton />
            <TipForm />
            <div className="frame">
              <div className="frame-head">
                <span>SHOUTOUT FEED</span>
                <span className="mono text-white/40">{uniqueTips.length}</span>
              </div>
              {uniqueTips.length === 0 ? (
                <div className="py-8 text-center mono text-[11px] text-white/25 tracking-widest">
                  AWAITING FIRST TIP
                </div>
              ) : (
                <div className="row-divide max-h-96 overflow-y-auto scroll-thin">
                  {uniqueTips.slice(0, 20).map((tip) => (
                    <div key={tip.id} className="px-4 py-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="mono text-sm text-emerald-300">
                          +{tip.amount} {tip.token}
                        </span>
                        {tip.verified && (
                          <span className="mono text-[10px] text-emerald-400 tracking-widest">✓ VERIFIED</span>
                        )}
                      </div>
                      <p className="text-xs text-white/70 mb-1.5 leading-relaxed">{tip.message}</p>
                      <div className="flex justify-between items-center text-[10px] mono text-white/30">
                        <span>{tip.sender.slice(0, 6)}…{tip.sender.slice(-4)}</span>
                        {tip.txHash && (
                          <a href={`https://bscscan.com/tx/${tip.txHash}`}
                             target="_blank" rel="noreferrer"
                             className="hover:text-white transition">BSCSCAN ↗</a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-[var(--line)] mt-10">
        <div className="max-w-[1400px] mx-auto px-6 py-5 flex items-center justify-between mono text-[10px] text-white/30 tracking-widest">
          <span>MEMECAST · AUTONOMOUS RADIO FOR FOUR.MEME</span>
          <span>BITQUERY · OPENROUTER · ELEVENLABS · VIEM · BNB</span>
        </div>
      </footer>
    </div>
  );
}

export default function Home() {
  return (
    <StateStreamProvider>
      <Dashboard />
    </StateStreamProvider>
  );
}
