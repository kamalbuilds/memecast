import { NextResponse } from "next/server";
import { fetchHotFourMemeLaunches } from "@/lib/bitquery";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const tokens = await fetchHotFourMemeLaunches(30);
    store.setTokens(tokens);
    return NextResponse.json({ tokens, fetchedAt: Date.now() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const code = msg.startsWith("NOT_IMPLEMENTED") ? 503 : 500;
    return NextResponse.json({ error: msg, tokens: [] }, { status: code });
  }
}
