import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";

const SEGMENTS_DIR = path.join(process.cwd(), "public", "segments");
const MAX_AGE_MS = Number(process.env.MEMECAST_SEGMENT_TTL_MS ?? 6 * 60 * 60 * 1000);

export async function pruneSegments(): Promise<{ removed: number; kept: number }> {
  let removed = 0;
  let kept = 0;
  let files: string[] = [];
  try {
    files = await readdir(SEGMENTS_DIR);
  } catch {
    return { removed: 0, kept: 0 };
  }
  const now = Date.now();
  await Promise.all(
    files.map(async (f) => {
      if (!f.endsWith(".mp3")) return;
      const full = path.join(SEGMENTS_DIR, f);
      try {
        const s = await stat(full);
        if (now - s.mtimeMs > MAX_AGE_MS) {
          await unlink(full);
          removed++;
        } else {
          kept++;
        }
      } catch {}
    }),
  );
  return { removed, kept };
}

export function startCleanupLoop() {
  const g = globalThis as unknown as { __memecast_cleanup?: boolean };
  if (g.__memecast_cleanup) return;
  g.__memecast_cleanup = true;
  const tick = () => {
    pruneSegments()
      .then((r) => {
        if (r.removed > 0) console.log(`[cleanup] pruned ${r.removed} segments, ${r.kept} kept`);
      })
      .catch((e) => console.error("[cleanup] failed:", e));
  };
  setTimeout(tick, 60_000);
  setInterval(tick, 5 * 60_000);
  console.log("[cleanup] started, TTL", MAX_AGE_MS, "ms");
}
