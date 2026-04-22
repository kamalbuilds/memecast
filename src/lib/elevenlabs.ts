import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const SEGMENTS_DIR = path.join(process.cwd(), "public", "segments");

export async function synthesize(text: string, id: string, voiceId?: string): Promise<{ url: string; bytes: number; durationSec: number }> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("NOT_IMPLEMENTED: waiting on ELEVENLABS_API_KEY");
  const vid = voiceId ?? process.env.ELEVENLABS_VOICE_ID ?? "21m00Tcm4TlvDq8ikWAM";

  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${vid}`, {
    method: "POST",
    headers: {
      "xi-api-key": key,
      "content-type": "application/json",
      accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text,
      model_id: "eleven_turbo_v2_5",
      voice_settings: { stability: 0.4, similarity_boost: 0.75, style: 0.6, use_speaker_boost: true },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`ElevenLabs ${res.status}: ${err}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  await mkdir(SEGMENTS_DIR, { recursive: true });
  const file = path.join(SEGMENTS_DIR, `${id}.mp3`);
  await writeFile(file, buf);
  const wordCount = text.split(/\s+/).length;
  const durationSec = Math.max(10, Math.round(wordCount / 2.6));
  return { url: `/segments/${id}.mp3`, bytes: buf.byteLength, durationSec };
}
