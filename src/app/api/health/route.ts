import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { hasSigner, signerAddress } from "@/lib/signer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const g = globalThis as unknown as { __memecast_loop?: boolean };
  const now = Date.now();
  const lastSegmentAgeSec = store.lastSegmentAt ? Math.floor((now - store.lastSegmentAt) / 1000) : null;
  const lastScanAgeSec = store.lastScanAt ? Math.floor((now - store.lastScanAt) / 1000) : null;
  const tipRecipient = process.env.MEMECAST_TIP_RECIPIENT ?? null;
  const chainId = Number(process.env.MEMECAST_BSC_CHAIN_ID ?? 56);

  return NextResponse.json({
    ok: true,
    t: now,
    env: {
      bitquery: !!process.env.BITQUERY_TOKEN,
      openrouter: !!process.env.OPENROUTER_API_KEY,
      elevenlabs: !!process.env.ELEVENLABS_API_KEY,
      tipRecipient: !!tipRecipient,
      bscRpc: !!process.env.MEMECAST_BSC_RPC,
      bnbSigner: hasSigner(),
      openrouterModel: process.env.OPENROUTER_MODEL ?? "google/gemini-2.5-flash",
    },
    tipRecipient,
    signerAddress: signerAddress(),
    chainId,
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
