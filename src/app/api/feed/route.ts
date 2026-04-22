import { store } from "@/lib/store";
import type { FeedEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (e: FeedEvent) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
        } catch {}
      };

      // initial hydration
      send({ type: "ping", t: Date.now() });
      for (const t of store.tokens.slice(0, 10)) send({ type: "token", token: t });
      for (const s of store.segments.slice(0, 3).reverse()) send({ type: "segment", segment: s });
      for (const tip of store.tips.slice(0, 5).reverse()) send({ type: "tip", tip });

      const unsub = store.subscribe(send);
      const heartbeat = setInterval(() => send({ type: "ping", t: Date.now() }), 15_000);

      const close = () => {
        clearInterval(heartbeat);
        unsub();
        try { controller.close(); } catch {}
      };
      // @ts-expect-error next types
      this.__close = close;
    },
    cancel() {
      // @ts-expect-error next types
      this.__close?.();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
