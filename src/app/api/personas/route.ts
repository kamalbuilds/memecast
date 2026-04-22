import { NextResponse } from "next/server";
import { listPersonas } from "@/lib/persona";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ personas: listPersonas().map(({ system: _s, ...rest }) => rest) });
}
