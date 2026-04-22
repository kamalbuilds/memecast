const DEFAULT_NAMESPACE = "memecast-dj";
const DEFAULT_ENDPOINT = "https://hub.membase.unibase.com";
const MEMORY_FILE = "recent-topics.json";
const MAX_STORED_ENTRIES = 64;

type MemoryEntry = {
  token: string;
  summary: string;
  persona: string;
  at: number;
};

const warned = new Set<string>();

function warnOnce(key: string, message: string) {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(message);
}

function envValue(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function getApiKey(): string | null {
  const apiKey = envValue("MEMBASE_API_KEY");
  if (apiKey) return apiKey;
  warnOnce("missing-api-key", "[membase] MEMBASE_API_KEY missing; Unibase memory disabled");
  return null;
}

function getEndpoint(): string {
  return (envValue("MEMBASE_ENDPOINT") ?? DEFAULT_ENDPOINT).replace(/\/+$/, "");
}

function getNamespace(): string {
  return envValue("MEMBASE_NAMESPACE") ?? DEFAULT_NAMESPACE;
}

function authHeaders(apiKey: string): HeadersInit {
  return {
    Authorization: `Bearer ${apiKey}`,
    "X-API-Key": apiKey,
  };
}

function normalizeEntry(value: unknown): MemoryEntry | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<MemoryEntry>;
  const token = typeof item.token === "string" ? item.token.trim() : "";
  const summary = typeof item.summary === "string" ? item.summary.trim() : "";
  const persona = typeof item.persona === "string" ? item.persona.trim() : "";
  const at = typeof item.at === "number" ? item.at : Number(item.at);
  if (!token || !summary || !persona || !Number.isFinite(at)) return null;
  return { token, summary, persona, at };
}

function sortAndTrim(entries: MemoryEntry[]): MemoryEntry[] {
  const seen = new Set<string>();
  const output: MemoryEntry[] = [];
  for (const entry of entries.sort((a, b) => b.at - a.at)) {
    const key = `${entry.token}|${entry.summary}|${entry.persona}|${entry.at}`;
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(entry);
    if (output.length >= MAX_STORED_ENTRIES) break;
  }
  return output;
}

async function downloadEntries(apiKey: string): Promise<MemoryEntry[]> {
  const params = new URLSearchParams({
    name: MEMORY_FILE,
    owner: getNamespace(),
  });
  try {
    const response = await fetch(`${getEndpoint()}/api/download?${params.toString()}`, {
      headers: authHeaders(apiKey),
      cache: "no-store",
    });
    if (response.status === 404) return [];
    if (!response.ok) {
      warnOnce("download-status", `[membase] download failed with status ${response.status}; continuing without recall`);
      return [];
    }
    const text = await response.text();
    if (!text.trim()) return [];
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) {
      warnOnce("download-format", "[membase] download payload was not an array; continuing without recall");
      return [];
    }
    return sortAndTrim(parsed.map((item) => normalizeEntry(item)).filter((item): item is MemoryEntry => item !== null));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnOnce("download-error", `[membase] download failed; continuing without recall (${message})`);
    return [];
  }
}

async function uploadEntries(apiKey: string, entries: MemoryEntry[]): Promise<void> {
  try {
    const response = await fetch(`${getEndpoint()}/api/upload`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(apiKey),
      },
      body: JSON.stringify({
        id: MEMORY_FILE,
        owner: getNamespace(),
        message: JSON.stringify(entries),
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      warnOnce("upload-status", `[membase] upload failed with status ${response.status}; continuing without persistence`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    warnOnce("upload-error", `[membase] upload failed; continuing without persistence (${message})`);
  }
}

export async function recallRecentTopics(limit = 10): Promise<Array<{ token: string; summary: string; persona: string; at: number }>> {
  const maxItems = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 10;
  if (maxItems === 0) return [];
  const apiKey = getApiKey();
  if (!apiKey) return [];
  const entries = await downloadEntries(apiKey);
  return entries.slice(0, maxItems);
}

export async function rememberSegment(entry: { token: string; summary: string; persona: string; at: number }): Promise<void> {
  const apiKey = getApiKey();
  if (!apiKey) return;
  const nextEntry = normalizeEntry(entry);
  if (!nextEntry) {
    warnOnce("invalid-entry", "[membase] invalid memory entry; skipping persistence");
    return;
  }
  const existing = await downloadEntries(apiKey);
  await uploadEntries(apiKey, sortAndTrim([nextEntry, ...existing]));
}
