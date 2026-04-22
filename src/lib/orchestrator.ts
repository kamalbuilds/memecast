import { randomUUID } from "node:crypto";
import { fetchHotFourMemeLaunches } from "./bitquery";
import { chat } from "./openrouter";
import { synthesize } from "./elevenlabs";
import { getPersona } from "./persona";
import { store } from "./store";
import type { PersonaId, Segment, Tip, TokenTick } from "./types";

const PERIOD_MS = Number(process.env.MEMECAST_PERIOD_MS ?? 4 * 60 * 1000);
const ROTATION: PersonaId[] = ["degen", "analyst", "bard"];

let started = false;
let rotationIdx = 0;

function pickPersona(): PersonaId {
  const p = ROTATION[rotationIdx % ROTATION.length];
  rotationIdx++;
  return p;
}

function pendingTipTopics(): string[] {
  const unread: Tip[] = store.tips.filter((t) => !t.shoutoutAt).slice(0, 3);
  const topics = unread.map((t) => `shoutout from ${t.sender}: "${t.message}" (${t.amount} ${t.token})`);
  const now = Date.now();
  for (const t of unread) t.shoutoutAt = now;
  return topics;
}

async function runCycle() {
  try {
    const tokens: TokenTick[] = await fetchHotFourMemeLaunches(30).catch(() => store.tokens);
    if (tokens.length) store.setTokens(tokens);

    const personaId = pickPersona();
    const persona = getPersona(personaId);
    const topics = pendingTipTopics();
    const top = (tokens.length ? tokens : store.tokens).slice(0, 6);
    const userPrompt = `Live four.meme launches on BNB Chain (30m window):\n${top.map((t, i) => `${i + 1}. $${t.symbol} bonding ${t.bondingCurvePct}%, ${t.buyers24h} buyers, age ${t.ageMinutes}m, vol $${Math.round(t.volumeUsd ?? 0).toLocaleString()}`).join("\n") || "(market quiet)"}\n${topics.length ? `\nShoutouts to read:\n- ${topics.join("\n- ")}` : ""}\n\nOpen with MemeCast station ID, feature 2-3 tokens, read shoutouts, CTA to tip.`;

    const transcript = await chat({
      system: persona.system,
      user: userPrompt,
      temperature: 0.9,
      maxTokens: 650,
    });
    const id = `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
    const { url, durationSec } = await synthesize(transcript, id, persona.voiceId);
    const seg: Segment = {
      id,
      createdAt: Date.now(),
      persona: personaId,
      topics,
      transcript,
      audioUrl: url,
      durationSec,
      tokens: top,
    };
    store.addSegment(seg);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[orchestrator] cycle failed:", msg);
  }
}

export function startOrchestrator() {
  const g = globalThis as unknown as { __memecast_loop?: boolean };
  if (started || g.__memecast_loop) return;
  started = true;
  g.__memecast_loop = true;
  const tick = () => { void runCycle(); };
  setTimeout(tick, 5_000);
  setInterval(tick, PERIOD_MS);
  console.log(`[orchestrator] started, period ${PERIOD_MS}ms`);
}

export async function triggerSegment(personaId?: PersonaId): Promise<Segment> {
  if (personaId) store.setPersona(personaId);
  const tokens = await fetchHotFourMemeLaunches(30).catch(() => store.tokens);
  if (tokens.length) store.setTokens(tokens);

  const pid: PersonaId = personaId ?? store.persona ?? pickPersona();
  const persona = getPersona(pid);
  const top = (tokens.length ? tokens : store.tokens).slice(0, 6);
  const shoutouts = store.drainShoutouts();
  const shoutLines = shoutouts.map((t) => `- ${t.sender}: "${t.message}" (${t.amount} ${t.token})`);

  const userPrompt = `Live four.meme launches on BNB Chain (30m window):\n${top
    .map((t, i) => `${i + 1}. $${t.symbol} bonding ${t.bondingCurvePct}%, ${t.buyers24h} buyers, age ${t.ageMinutes}m, vol $${Math.round(t.volumeUsd ?? 0).toLocaleString()}`)
    .join("\n") || "(market quiet, hype the upcoming drops)"}\n${
    shoutLines.length ? `\nListener shoutouts to read on-air:\n${shoutLines.join("\n")}` : ""
  }\n\nOpen with the MemeCast station ID, feature 2-3 tokens with specific numbers, weave in every shoutout, tease next drop. Pure spoken text, 60-90 seconds.`;

  const transcript = await chat({
    system: persona.system,
    user: userPrompt,
    temperature: 0.9,
    maxTokens: 650,
  });
  const id = `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
  const { url, durationSec } = await synthesize(transcript, id, persona.voiceId);
  const seg: Segment = {
    id,
    createdAt: Date.now(),
    persona: pid,
    topics: [...top.slice(0, 3).map((t) => t.symbol), ...shoutouts.map((t) => `tip:${t.sender}`)],
    transcript,
    audioUrl: url,
    durationSec,
    tokens: top,
  };
  store.addSegment(seg);
  return seg;
}
