import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { store } from "@/lib/store";
import type { Tip } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Partial<Tip>;
    const sender = (body.sender ?? "").toString().trim().slice(0, 64);
    const token = (body.token ?? "BNB").toString().trim().slice(0, 16).toUpperCase();
    const message = (body.message ?? "").toString().trim().slice(0, 240);
    const amount = Number(body.amount);

    if (!sender) return NextResponse.json({ error: "sender required" }, { status: 400 });
    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: "amount must be > 0" }, { status: 400 });
    if (!message) return NextResponse.json({ error: "message required" }, { status: 400 });

    const tip: Tip = {
      id: randomUUID(),
      createdAt: Date.now(),
      sender,
      amount,
      token,
      message,
      txHash: body.txHash?.toString(),
      shoutoutAt: undefined,
    };
    store.addTip(tip);
    return NextResponse.json(tip);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ tips: store.tips.slice(0, 25) });
}
