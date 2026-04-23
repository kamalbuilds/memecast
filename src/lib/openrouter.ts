import OpenAI from "openai";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const DGRID_BASE_URL = "https://api.dgrid.ai/v1";

type ProviderConfig = {
  name: "dgrid" | "openrouter";
  apiKey: string;
  baseURL: string;
};

let providerLogged = false;

function envValue(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function resolveProvider(): ProviderConfig {
  const dgridKey = envValue("DGRID_API_KEY");
  if (dgridKey) {
    return {
      name: "dgrid",
      apiKey: dgridKey,
      baseURL: envValue("DGRID_BASE_URL") ?? DGRID_BASE_URL,
    };
  }

  const openrouterKey = envValue("OPENROUTER_API_KEY");
  if (!openrouterKey) throw new Error("NOT_IMPLEMENTED: waiting on OPENROUTER_API_KEY or DGRID_API_KEY");
  return {
    name: "openrouter",
    apiKey: openrouterKey,
    baseURL: OPENROUTER_BASE_URL,
  };
}

function client() {
  const provider = resolveProvider();
  if (!providerLogged) {
    providerLogged = true;
    console.log(`[llm] active provider=${provider.name} baseURL=${provider.baseURL}`);
  }
  return new OpenAI({
    apiKey: provider.apiKey,
    baseURL: provider.baseURL,
    defaultHeaders: {
      "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
      "X-Title": "MemeCast",
    },
  });
}

const DEFAULT_MODEL = "deepseek/deepseek-chat-v3.1:free";
const FALLBACK_MODELS = [
  "deepseek/deepseek-chat-v3.1:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "google/gemini-2.0-flash-exp:free",
  "mistralai/mistral-small-3.1-24b-instruct:free",
];

function modelChain(preferred?: string): string[] {
  const envModel = envValue("OPENROUTER_MODEL");
  const head = preferred ?? envModel ?? DEFAULT_MODEL;
  const seen = new Set<string>();
  const chain: string[] = [];
  for (const m of [head, ...FALLBACK_MODELS]) {
    if (!seen.has(m)) {
      seen.add(m);
      chain.push(m);
    }
  }
  return chain;
}

export async function chat(opts: {
  system: string;
  user: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const c = client();
  const chain = modelChain(opts.model);
  let lastErr: unknown;
  for (const model of chain) {
    try {
      const res = await c.chat.completions.create({
        model,
        temperature: opts.temperature ?? 0.9,
        max_tokens: opts.maxTokens ?? 600,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
      });
      const text = res.choices?.[0]?.message?.content;
      if (!text) throw new Error("LLM provider returned empty completion");
      return text.trim();
    } catch (err) {
      lastErr = err;
      console.warn(`[llm] model ${model} failed, trying next`, (err as Error).message);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("LLM chain exhausted");
}
