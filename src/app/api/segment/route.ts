import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { fetchHotFourMemeLaunches } from "@/lib/bitquery";
import { chat } from "@/lib/openrouter";
import { synthesize } from "@/lib/elevenlabs";
import { getPersona } from "@/lib/persona";
import { store } from "@/lib/store";
import type { PersonaId, Segment, TokenTick } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

const RATE_WINDOW_MS = 60_000;
const g = globalThis as unknown as { __memecast_segment_last?: number };

function rateLimit(): { ok: true } | { ok: false; retryAfter: number } {
  const now = Date.now();
  const last = g.__memecast_segment_last ?? 0;
  const delta = now - last;
  if (delta < RATE_WINDOW_MS) return { ok: false, retryAfter: Math.ceil((RATE_WINDOW_MS - delta) / 1000) };
  g.__memecast_segment_last = now;
  return { ok: true };
}

function buildUserPrompt(tokens: TokenTick[], topics: string[]): string {
  const top = tokens.slice(0, 6).map((t, i) =>
    `${i + 1}. $${t.symbol} (${t.name}) — bonding ${t.bondingCurvePct}%, ${t.buyers24h} buyers, age ${t.ageMinutes}m, vol $${Math.round(t.volumeUsd ?? 0).toLocaleString()}${t.priceUsd ? `, px $${t.priceUsd.toFixed(6)}` : ""}`
  ).join("\n");
  const extra = topics.length ? `\n\nListener topics to weave in: ${topics.join(", ")}.` : "";
  return `Live four.meme launches in the last 30 minutes on BNB Chain:\n${top || "(no fresh launches — riff on the quiet market)"}\n\nPick 2-3 tokens to feature. Open with a station ID mentioning MemeCast. Close with a call-to-action to tip.${extra}`;
}

export async function POST(req: Request) {
  try {
    const rl = rateLimit();
    if (!rl.ok) {
      return NextResponse.json(
        { error: "rate_limited", retryAfter: rl.retryAfter },
        { status: 429, headers: { "Retry-After": String(rl.retryAfter) } },
      );
    }
    const body = (await req.json().catch(() => ({}))) as { persona?: PersonaId; topics?: string[] };
    const personaId: PersonaId = body.persona ?? "degen";
    const topics = Array.isArray(body.topics) ? body.topics.filter((s) => typeof s === "string").slice(0, 5) : [];
    const persona = getPersona(personaId);
    if (!persona) return NextResponse.json({ error: `Unknown persona: ${personaId}` }, { status: 400 });

    let tokens: TokenTick[] = [];
    try { tokens = await fetchHotFourMemeLaunches(30); } catch { tokens = store.tokens; }

    const transcript = await chat({
      system: persona.system,
      user: buildUserPrompt(tokens, topics),
      temperature: 0.9,
      maxTokens: 650,
    });

    const id = `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
    const { url, durationSec } = await synthesize(transcript, id, persona.voiceId);

    const segment: Segment = {
      id,
      createdAt: Date.now(),
      persona: personaId,
      topics,
      transcript,
      audioUrl: url,
      durationSec,
      tokens: tokens.slice(0, 6),
    };
    store.addSegment(segment);
    return NextResponse.json(segment);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const code = msg.startsWith("NOT_IMPLEMENTED") ? 503 : 500;
    return NextResponse.json({ error: msg }, { status: code });
  }
}
