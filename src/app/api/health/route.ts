import { NextResponse } from "next/server";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const g = globalThis as unknown as { __memecast_loop?: boolean };
  const now = Date.now();
  const lastSegmentAgeSec = store.lastSegmentAt ? Math.floor((now - store.lastSegmentAt) / 1000) : null;
  const lastScanAgeSec = store.lastScanAt ? Math.floor((now - store.lastScanAt) / 1000) : null;

  return NextResponse.json({
    ok: true,
    t: now,
    env: {
      BITQUERY_TOKEN: !!process.env.BITQUERY_TOKEN,
      OPENROUTER_API_KEY: !!process.env.OPENROUTER_API_KEY,
      ELEVENLABS_API_KEY: !!process.env.ELEVENLABS_API_KEY,
      MEMECAST_TIP_RECIPIENT: !!process.env.MEMECAST_TIP_RECIPIENT,
      BSC_RPC_URL: !!process.env.BSC_RPC_URL,
    },
    orchestrator: { running: !!g.__memecast_loop },
    stats: {
      segments: store.segments.length,
      tips: store.tips.length,
      tokens: store.tokens.length,
      pendingShoutouts: store.pendingShoutouts.length,
      listeners: store.listenersCount,
      lastSegmentAgeSec,
      lastScanAgeSec,
    },
  });
}
