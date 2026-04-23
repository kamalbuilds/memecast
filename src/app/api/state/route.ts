import { NextResponse } from "next/server";
import { access } from "node:fs/promises";
import path from "node:path";
import { store } from "@/lib/store";
import { listPersonas, getPersona } from "@/lib/persona";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function fileExists(rel: string): Promise<boolean> {
  try {
    await access(path.join(process.cwd(), "public", rel.replace(/^\//, "")));
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  const snapshot = store.snapshot();
  const checked = await Promise.all(
    snapshot.segments.map(async (s) => ((await fileExists(s.audioUrl)) ? s : null)),
  );
  const segments = checked.filter((s): s is NonNullable<typeof s> => s !== null);
  store.segments = store.segments.filter((s) => segments.some((k) => k.id === s.id));

  const currentPersona = getPersona(snapshot.persona);
  const { system: _s, ...personaWithoutSystem } = currentPersona;

  return NextResponse.json({
    ...snapshot,
    segments,
    persona: personaWithoutSystem,
    personas: listPersonas().map(({ system: _s, voiceId: _v, ...rest }) => rest),
    env: {
      bitquery: !!process.env.BITQUERY_TOKEN,
      openrouter: !!process.env.OPENROUTER_API_KEY,
      elevenlabs: !!process.env.ELEVENLABS_API_KEY,
      tipRecipient: !!process.env.MEMECAST_TIP_RECIPIENT,
    },
    tipRecipient: process.env.MEMECAST_TIP_RECIPIENT ?? null,
    chainId: Number(process.env.MEMECAST_BSC_CHAIN_ID ?? 56),
  });
}
