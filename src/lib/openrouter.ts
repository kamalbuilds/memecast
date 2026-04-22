import OpenAI from "openai";

function client() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("NOT_IMPLEMENTED: waiting on OPENROUTER_API_KEY");
  return new OpenAI({
    apiKey: key,
    baseURL: "https://openrouter.ai/api/v1",
    defaultHeaders: {
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
      "X-Title": "MemeCast",
    },
  });
}

export async function chat(opts: {
  system: string;
  user: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const c = client();
  const res = await c.chat.completions.create({
    model: opts.model ?? "anthropic/claude-sonnet-4.5",
    temperature: opts.temperature ?? 0.9,
    max_tokens: opts.maxTokens ?? 600,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
  });
  const text = res.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenRouter returned empty completion");
  return text.trim();
}
