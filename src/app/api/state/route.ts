import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { listPersonas } from "@/lib/persona";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ...store.snapshot(),
    personas: listPersonas().map(({ system: _s, ...rest }) => rest),
    env: {
      bitquery: !!process.env.BITQUERY_TOKEN,
      openrouter: !!process.env.OPENROUTER_API_KEY,
      elevenlabs: !!process.env.ELEVENLABS_API_KEY,
    },
  });
}
