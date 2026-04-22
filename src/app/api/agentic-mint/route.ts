import { NextResponse } from "next/server";
import { mintCoinOfTheHour, pickCoinOfTheHour } from "@/lib/agentic";
import { hasSigner } from "@/lib/signer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET() {
  const pick = pickCoinOfTheHour();
  return NextResponse.json({
    signer: hasSigner(),
    pick,
  });
}

export async function POST(req: Request) {
  if (!hasSigner()) {
    return NextResponse.json(
      { error: "NOT_IMPLEMENTED", message: "BNB_PRIVATE_KEY missing" },
      { status: 501 }
    );
  }
  const body = await req.json().catch(() => ({}));
  const pick = pickCoinOfTheHour();
  if (!pick) {
    return NextResponse.json(
      { error: "no_candidate", message: "scanner has no tokens yet" },
      { status: 409 }
    );
  }
  const name: string = body.name ?? `MemeCast ${pick.token.symbol} Echo`;
  const symbol: string = body.symbol ?? `MC${pick.token.symbol}`.slice(0, 10);
  const metadataUri: string | undefined = body.metadataUri;
  const initialBuyBnb: string | undefined = body.initialBuyBnb;

  try {
    const res = await mintCoinOfTheHour({ name, symbol, metadataUri, initialBuyBnb });
    return NextResponse.json({
      ok: true,
      pick,
      mint: { txHash: res.txHash, from: res.from, name, symbol },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const status = msg.startsWith("NOT_IMPLEMENTED") ? 501 : 500;
    return NextResponse.json({ error: "mint_failed", message: msg }, { status });
  }
}
