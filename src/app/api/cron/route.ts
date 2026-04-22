import { NextResponse } from "next/server";
import { startOrchestrator } from "@/lib/orchestrator";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  startOrchestrator();
  return NextResponse.json({ ok: true, started: true });
}
