import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { store } from "@/lib/store";
import { verifyBnbTip, isTipConsumed, markTipConsumed } from "@/lib/bsc";
import type { Tip } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TIP_RECIPIENT = process.env.MEMECAST_TIP_RECIPIENT;
const MIN_BNB = Number(process.env.MEMECAST_MIN_TIP_BNB ?? "0.0005");
const ALLOW_UNVERIFIED = process.env.MEMECAST_ALLOW_UNVERIFIED_TIPS === "1";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Partial<Tip> & { amountBNB?: number };
    const sender = (body.sender ?? "").toString().trim().slice(0, 64);
    const token = (body.token ?? "BNB").toString().trim().slice(0, 16).toUpperCase();
    const message = (body.message ?? "").toString().trim().slice(0, 240);
    const amount = Number(body.amount ?? body.amountBNB);
    const txHash = body.txHash?.toString().trim();

    if (!sender) return NextResponse.json({ error: "sender required" }, { status: 400 });
    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "amount must be > 0" }, { status: 400 });
    if (!message) return NextResponse.json({ error: "message required" }, { status: 400 });

    if (txHash && isTipConsumed(txHash)) {
      return NextResponse.json({ error: "duplicate_tx: this txHash already tipped" }, { status: 409 });
    }

    let verified = false;
    let verification: Awaited<ReturnType<typeof verifyBnbTip>> | undefined;
    if (txHash && token === "BNB") {
      verification = await verifyBnbTip(txHash, {
        to: TIP_RECIPIENT,
        minBnb: Math.min(amount, MIN_BNB),
        sender,
      });
      verified = verification.ok;
      if (!verified && !ALLOW_UNVERIFIED) {
        return NextResponse.json({ error: `tip rejected: ${verification.reason}`, verification }, { status: 402 });
      }
    } else if (!ALLOW_UNVERIFIED) {
      return NextResponse.json({ error: "txHash required for on-chain verification" }, { status: 400 });
    }

    const tip: Tip = {
      id: randomUUID(),
      createdAt: Date.now(),
      sender,
      amount: verification?.valueBnb ?? amount,
      token,
      message,
      txHash,
      shoutoutAt: undefined,
      verified,
    };
    if (txHash && verified) markTipConsumed(txHash);
    store.addTip(tip);
    return NextResponse.json({ ...tip, verification });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ tips: store.tips.slice(0, 25) });
}
