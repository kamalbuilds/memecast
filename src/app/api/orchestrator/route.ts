import { NextResponse } from "next/server";
import { startOrchestrator } from "@/lib/orchestrator";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  startOrchestrator();
  return NextResponse.json({
    started: true,
    lastScanAt: store.lastScanAt,
    lastSegmentAt: store.lastSegmentAt,
    segments: store.segments.length,
    tokens: store.tokens.length,
  });
}

export async function POST() {
  startOrchestrator();
  return NextResponse.json({ started: true });
}
