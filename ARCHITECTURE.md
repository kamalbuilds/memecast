# MemeCast Architecture

## System Overview

MemeCast is a real-time broadcast system combining four independent streams:

1. **Token Scanning**: Bitquery polls four.meme launches every 30 minutes
2. **LLM Commentary**: OpenRouter generates context-aware meme analysis per persona
3. **Audio Synthesis**: ElevenLabs converts transcripts to MP3 with voice styling
4. **On-Chain Verification**: Viem verifies BNB tips, prevents replay, queues shoutouts

All four streams feed into a **unified state store** that broadcasts updates via **Server-Sent Events (SSE)** to connected clients.

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                      TOKEN DISCOVERY LAYER                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Bitquery GraphQL ──> Hot Token Ticks <── Scanner Cache         │
│  (four.meme DEX)       (score: vol + buyers + bonding curve)    │
│                                                                   │
└──────────────────────┬──────────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                    LLM GENERATION LAYER                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Persona System Prompt ──┐                                       │
│  Current Tokens        ──┼──> OpenRouter/DGrid ──> Transcript   │
│  Membase Recall        ──┤    (with fallback chain)              │
│  Pending Tips/Shoutouts─┘                                        │
│                                                                   │
│  (Rotation: degen → analyst → bard → repeat)                    │
│                                                                   │
└──────────────────────┬──────────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                    AUDIO SYNTHESIS LAYER                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Transcript + Voice ID ──> ElevenLabs TTS ──> MP3 (public/)     │
│                           (11_turbo_v2_5)       + Duration       │
│                                                                   │
└──────────────────────┬──────────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                       UNIFIED STORE                              │
├─────────────────────────────────────────────────────────────────┤
│  segments[]  │  tips[]  │  tokens[]  │  pendingShoutouts[]      │
│  listeners   │  lastScanAt  │  lastSegmentAt  │  persona         │
└──────────────────────┬──────────────────────────────────────────┘
                       │
       ┌───────────────┼───────────────┐
       ▼               ▼               ▼
    HTTP API      SSE Feed        State Snapshot
  (POST/GET)      (EventSource)    (health/state)
       │               │               │
       └───────────────┴───────────────┘
                       │
                       ▼
                  Frontend Client
                  (listen + interact)
```

**Parallel Paths**:

```
ORCHESTRATOR LOOP (background)          ON-DEMAND PATH (HTTP)
═══════════════════════════════         ════════════════════════
                                        
setInterval(runCycle, PERIOD)           POST /api/segment
    ├─ fetchHotTokens()                     ├─ rateLimit() [1 seg/min]
    ├─ pickPersona()                        ├─ fetchHotTokens()
    ├─ getPendingTips()                     ├─ buildPrompt()
    ├─ recallMemory()                       ├─ chat()
    ├─ chat()                               ├─ synthesize()
    ├─ synthesize()                         └─ addSegment()
    ├─ rememberSegment()                    
    └─ addSegment()                     POST /api/tip
        │                                   ├─ verifyBnbTip()
        └─> store.subscribe(send)           ├─ markConsumed()
            └─> SSE push                    ├─ queueShoutout()
                                            └─ addTip()
                                                │
                                                └─> next cycle
```

## API Contract

### Ingress Routes

| Route | Method | Purpose | Rate Limit |
|-------|--------|---------|-----------|
| `/api/segment` | POST | On-demand generation | 1 per minute per client |
| `/api/tip` | POST | Submit tip + verify BNB | no limit (dedup via txHash) |
| `/api/scanner` | GET | Force token scan | no limit |
| `/api/agentic-mint` | POST | Mint Coin of Hour | no limit (gas cost only) |
| `/api/orchestrator` | POST | Start background loop | idempotent |

### Egress Routes

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/feed` | GET | SSE stream (segments, tips, tokens, pings) |
| `/api/state` | GET | Current snapshot (all data + env status) |
| `/api/health` | GET | Diagnostic (ready checks, stats, signer addr) |

### Data Models

**Segment** (broadcast unit):
```typescript
interface Segment {
  id: string;                  // timestamp-36 + uuid slice
  createdAt: number;           // milliseconds
  persona: PersonaId;          // degen|analyst|bard
  topics: string[];            // tip shoutouts + user topics
  transcript: string;          // raw LLM output
  audioUrl: string;            // /segments/{id}.mp3
  durationSec?: number;        // estimated TTS duration
  tokens?: TokenTick[];        // featured in this segment
}
```

**Tip** (listener micropayment):
```typescript
interface Tip {
  id: string;                  // UUID
  createdAt: number;           // milliseconds
  sender: string;              // listener name (32 chars max)
  amount: number;              // BNB or other token amount
  token: string;               // BNB|ETH|... (16 chars max)
  message: string;             // shoutout text (240 chars max)
  txHash?: string;             // optional BNB tx for verification
  shoutoutAt?: number;         // when shoutout was read on air
  verified?: boolean;          // BNB verification result
}
```

**TokenTick** (market snapshot):
```typescript
interface TokenTick {
  address: string;             // smart contract on BNB Chain
  symbol: string;              // ticker (e.g., MOON)
  name: string;                // full name
  bondingCurvePct: number;      // progress to final bonding curve
  buyers24h: number;            // unique buyer count last 24h
  ageMinutes: number;           // time since launch
  priceUsd?: number;            // last known price
  marketCapUsd?: number;        // calculated market cap
  volumeUsd?: number;           // trading volume
}
```

## Component Breakdown

### 1. Token Scanner (`lib/bitquery.ts`)

**Input**: Bitquery API endpoint + token

**Function**: `fetchHotFourMemeLaunches(limit=20): Promise<TokenTick[]>`

**GraphQL Query**:
- Filters: `fourmeme_v1|four_meme|fourmeme` DEX protocol names
- Time window: last 30 minutes
- Order by: volume descending
- Extracts: symbol, price, buyer count, trade count, volume

**Output**: Sorted array of hot tokens with scores

**Caching**: 
- Stored in `store.tokens` (in-memory, survives across requests)
- Last fetch timestamp tracked in `store.lastScanAt`
- Fallback: if Bitquery is down, use cached tokens

**Failure modes**:
- `NOT_IMPLEMENTED`: `BITQUERY_TOKEN` missing → 503
- Network error → logged, fallback to cache

### 2. LLM Agent (`lib/openrouter.ts`)

**Input**: system prompt (persona rules) + user prompt (market data + tips)

**Function**: `chat(opts): Promise<string>`

**Clients**:
- Primary: OpenRouter (`OPENROUTER_API_KEY`)
- Fallback: DGrid gateway (`DGRID_API_KEY`)
- Both use OpenAI-compatible SDK

**Model chain**:
1. User preference (`OPENROUTER_MODEL` env)
2. Default: `google/gemini-2.5-flash`
3. Fallback 1: `deepseek/deepseek-chat`
4. Fallback 2: `meta-llama/llama-3.3-70b-instruct`

**Request parameters**:
- Temperature: 0.9 (creative, not deterministic)
- Max tokens: 650 (roughly 90 seconds of speech)
- Headers: `X-Title: MemeCast` + `HTTP-Referer` (for tracking)

**Failure modes**:
- `NOT_IMPLEMENTED`: No API key → 503
- Model failure → retry next in chain
- All models fail → error bubbles (caught by caller)

**Latency**: ~2-5 seconds (Gemini), ~5-10 seconds (DeepSeek/Llama)

### 3. Audio Synthesis (`lib/elevenlabs.ts`)

**Input**: transcript text + voice ID + persona style rules

**Function**: `synthesize(text, id, voiceId): Promise<{url, bytes, durationSec}>`

**ElevenLabs Config**:
- Model: `eleven_turbo_v2_5` (fastest + good quality)
- Stability: 0.4 (slight variation between runs)
- Similarity: 0.75 (stay close to base voice)
- Style: 0.6 (add personality but stay understandable)
- Speaker boost: enabled (louder, clearer)

**Voice IDs** (per persona):
- Degen: aggressive, fast-paced
- Analyst: measured, clear
- Bard: musical, warm

**Output**:
- MP3 file → `public/segments/{id}.mp3` (served as static)
- Byte count (for size estimation)
- Duration in seconds (estimated from word count)

**Failure modes**:
- `NOT_IMPLEMENTED`: `ELEVENLABS_API_KEY` missing → 503
- Rate limit → error (no retry in current code)
- Invalid text → ElevenLabs returns error

**Latency**: ~3-8 seconds (depends on transcript length)

### 4. Tip Verification (`lib/bsc.ts`)

**Input**: Bitquery transaction hash + expected recipient/amount/sender

**Function**: `verifyBnbTip(txHash, expected): Promise<TipVerification>`

**Viem Chain Interaction**:
- Public client on BNB Chain (via `BSC_RPC_URL` RPC)
- Calls `getTransaction()` and `getTransactionReceipt()`
- Retry logic: 5 attempts with exponential backoff (0ms, 800ms, 1.6s, 3.2s, 5s)

**Verification Checks**:
1. Tx hash format (0x + 64 hex chars)
2. Tx exists on chain
3. Tx status = success (not reverted)
4. Recipient matches expected address
5. Sender matches (optional)
6. Amount >= minimum (optional)

**Caching**:
- Verification result cached for 10 minutes (TTL)
- Consumed tx hashes cached for 24 hours (prevent replay)
- Both stored in memory (globalThis)

**Failure modes**:
- Invalid hash format → `ok: false`
- Tx not found after 5 retries → `ok: false` + cached
- Amount too low → `ok: false`
- Recipient mismatch → `ok: false`
- Network error → error (RPC down)

**Latency**: ~1-2 seconds (immediate if cached, up to 10+ seconds if retrying)

### 5. Persona System (`lib/persona.ts`)

**Three personas**:

```typescript
Degen {
  id: "degen",
  name: "The Degen",
  tagline: "high-risk, high-reward",
  color: "#FF6B6B",  // red
  voiceId: "...",
  system: "You are a degenerate crypto trader..."
}

Analyst {
  id: "analyst",
  name: "The Analyst",
  tagline: "data-driven and risk-aware",
  color: "#4ECDC4",  // teal
  voiceId: "...",
  system: "You are a quantitative analyst..."
}

Bard {
  id: "bard",
  name: "The Bard",
  tagline: "storyteller and meme historian",
  color: "#FFE66D",  // gold
  voiceId: "...",
  system: "You are a creative storyteller..."
}
```

**Persona Rotation**:
- Orchestrator picks persona sequentially: degen → analyst → bard → degen
- Index increments on each cycle
- On-demand calls can override with query param

**System Prompts**:
- Each persona has hardcoded rules in `src/lib/persona.ts`
- Rules control tone, risk language, metric focus, storytelling style
- Injected into LLM request as system message

### 6. DJ Memory (`lib/membase.ts`)

**Purpose**: Store what was just said to avoid repetition

**Membase Vault** (Unibase):
- Endpoint: `https://hub.membase.unibase.com`
- Auth: Bearer token in `MEMBASE_API_KEY`
- Namespace: `memecast-dj` (customizable)
- Storage file: `recent-topics.json`

**Memory Entry** (what we remember):
```typescript
{
  token: string;       // "MOON" or "market"
  summary: string;     // first 120 chars of transcript
  persona: string;     // "degen"|"analyst"|"bard"
  at: number;          // timestamp
}
```

**Operations**:
1. **Recall**: `recallRecentTopics(limit=10)` → fetch latest entries, sorted by timestamp
2. **Remember**: `rememberSegment(entry)` → append new entry, trim to 64 max, upload

**Deduplication**:
- Entry key = `${token}|${summary}|${persona}|${at}`
- Seen set prevents duplicates when sorting

**Fallback**: If Membase is down or unconfigured, continues without memory (no fatal error)

**Latency**: ~500ms-1s (HTTP round trip to Unibase)

### 7. Store (`lib/store.ts`)

**Singleton in-memory state** (survives within single Node.js process):

```typescript
class Store {
  segments: Segment[] = [];
  tips: Tip[] = [];
  tokens: TokenTick[] = [];
  pendingShoutouts: Tip[] = [];  // tips queued for broadcast
  
  listenersCount: number = 0;
  lastSegmentAt: number = 0;
  lastScanAt: number = 0;
  persona: PersonaId = "degen";
}
```

**Methods**:
- `addSegment(s)` → push to array + notify SSE subscribers
- `addTip(t)` → push + enqueue shoutout + notify SSE
- `setTokens(ts)` → replace array + update lastScanAt
- `drainShoutouts()` → return all pending + clear array
- `snapshot()` → return all data as JSON
- `subscribe(fn)` → register callback for updates

**Pruning** (`lib/cleanup.ts`):
- Segments kept: last 50 (older ones deleted)
- Tips kept: last 100 (older ones deleted)
- Triggered on each addSegment() call

**Thread safety**: Node.js single-threaded, so no race conditions within one process

**State loss**: If process restarts, state lost (next build/deploy). Membase stores long-term memory.

### 8. Signer (`lib/signer.ts`)

**Purpose**: Sign transactions for minting tokens

**Setup**:
- Private key loaded from `BNB_PRIVATE_KEY` (32-byte hex)
- Converted to Viem account via `privateKeyToAccount()`
- WalletClient created with account + BNB Chain

**Functions**:
- `hasSigner()` → boolean (key present and valid format?)
- `signerAddress()` → string | null (derived address from key)
- `walletClient()` → WalletClient (throws if no key)

**Security**:
- Key read at runtime, never logged
- Never exposed in API responses (only address)
- Stored in `.env.local` (never committed)

### 9. Agentic Mint (`lib/agentic.ts`)

**Purpose**: Autonomous token creation for Coin of the Hour

**Coin of the Hour Selection**:
- Scores all tokens: `volume * 0.6 + buyers * 50 + bondingCurvePct * 1000`
- Picks highest-scoring token
- Returns score + reason (e.g., "vol $12000 · buyers 150 · bond 78%")

**Mint Function**:
- Requires: `FOURMEME_FACTORY_ADDRESS` + `FOURMEME_FACTORY_ABI` + `BNB_PRIVATE_KEY`
- Calls factory contract's mint function (default: `createToken`)
- Parameters: name, symbol, metadata URI, optional BNB for initial buy
- Uses Viem's `walletClient.writeContract()` to sign + broadcast
- Returns tx hash + signer address

**Failure modes**:
- No signer → `NOT_IMPLEMENTED: BNB_PRIVATE_KEY missing`
- No factory address → `NOT_IMPLEMENTED: FOURMEME_FACTORY_ADDRESS missing`
- No ABI → `NOT_IMPLEMENTED: FOURMEME_FACTORY_ABI missing`
- ABI not valid JSON → `NOT_IMPLEMENTED: invalid JSON`
- Tx fails on-chain → error from Viem (insufficient balance, etc.)

### 10. Orchestrator (`lib/orchestrator.ts`)

**Background loop** that periodically generates segments and broadcasts via SSE

**Startup**:
- Called from `/api/orchestrator` POST or on first request
- Idempotent: checks `started` flag + global `__memecast_loop` to prevent duplicates
- Initial delay: 5 seconds (let the app boot)
- Interval: `MEMECAST_PERIOD_MS` (default 4 minutes)

**Per-cycle** (runCycle):
1. Fetch hot tokens from Bitquery (fallback: cache)
2. Pick persona (rotate through degen/analyst/bard)
3. Drain pending shoutouts from tips
4. Recall recent topics from Membase (avoid repetition)
5. Build LLM prompt with tokens + shoutouts + avoid list
6. Call `chat()` with persona system prompt
7. Call `synthesize()` to generate audio
8. Create segment object + store
9. Remember segment in Membase

**Error handling**:
- Any error caught and logged (cycle doesn't crash loop)
- If Bitquery down, use cached tokens
- If LLM fails, entire cycle skipped (logged)
- If Membase down, continues without memory

**SSE Broadcast**:
- `store.subscribe()` registers callback
- Each SSE client gets `segment` event with full data
- Frontend listens and plays audio

## Request/Response Flow

### On-Demand Segment (POST /api/segment)

```
POST /api/segment?persona=analyst&topics=governance
│
├─ [Express] rateLimit check (1 per minute)
├─ [Express] buildUserPrompt(tokens, topics)
├─ [Bitquery] fetchHotFourMemeLaunches() [cached if down]
├─ [OpenRouter] chat(persona.system, userPrompt)
│                  └─ retry chain: Gemini → DeepSeek → Llama
├─ [ElevenLabs] synthesize(transcript, voiceId)
│                └─ write to public/segments/{id}.mp3
├─ [Store] addSegment(segment)
│          └─ notify SSE listeners
├─ [Membase] rememberSegment() [background, no wait]
│
└─ 200 OK { id, createdAt, persona, transcript, audioUrl, ... }
```

**Latency**: ~8-15 seconds (Bitquery 1s + LLM 2-5s + ElevenLabs 3-8s)

### Tip Submission (POST /api/tip)

```
POST /api/tip
{ sender: "alice", amount: 0.1, token: "BNB", message: "...", txHash: "0x..." }
│
├─ [Validation] Check sender, amount, message format
├─ [Dedupe Cache] isTipConsumed(txHash)?
├─ [BSC Verification] verifyBnbTip(txHash, expected) [if txHash provided]
│                     └─ retry loop + cache
├─ [Store] addTip(tip)
│          ├─ enqueue shoutout
│          └─ notify SSE listeners
├─ [Dedupe] markTipConsumed(txHash)
│
└─ 200 OK { id, verified, verification: {...} }
```

**Latency**: ~1-2 seconds (cached verification) or ~10 seconds (fetching from BSC)

### SSE Stream (GET /api/feed)

```
GET /api/feed
│
├─ [Initial Hydration]
│  ├─ ping event
│  ├─ recent tokens (up to 10)
│  ├─ recent segments (up to 3)
│  └─ recent tips (up to 5)
│
├─ [Store.subscribe] Register callback
├─ [Heartbeat] send ping every 15s
│
├─ [Listener A emits tip] → controller.enqueue("data: {type: tip, ...}\n\n")
├─ [Listener B triggers segment] → controller.enqueue("data: {type: segment, ...}\n\n")
├─ [Orchestrator cycle] → controller.enqueue("data: {type: segment, ...}\n\n")
│
└─ [Client disconnect] → unsubscribe + cancel heartbeat
```

**Events**:
- `ping` (heartbeat, no data)
- `segment` (broadcast with transcript + audioUrl)
- `tip` (listener payment + shoutout)
- `token` (market tick update)

## Deployment Topology

### Local Development

```
npm run dev
├─ Next.js dev server on :3000
├─ In-memory state (lost on restart)
├─ Membase optional (set MEMBASE_API_KEY)
└─ All external APIs (Bitquery, OpenRouter, ElevenLabs, BSC RPC)
```

### Serverless (Vercel, AWS Lambda, CloudFlare Workers)

```
Function invocation (HTTP request)
├─ State store re-instantiated (no cross-request memory)
│  └─ Problem: Orchestrator loop dies between requests
├─ Solution: Use external state store (Supabase, DynamoDB)
│           or scheduled external cron that calls /api/orchestrator
└─ Membase solves long-term memory (shared vault)
```

### Self-Hosted (Docker, VPS)

```
Node.js process (long-lived)
├─ In-memory state persists across requests
├─ Orchestrator loop runs continuously
├─ Membase optional (for historical recall)
└─ Scheduled backup of state to database recommended
```

## Scaling Considerations

### Bottlenecks

1. **ElevenLabs**: 1 TTS call per segment (~3-8s), can be parallel
2. **Bitquery**: 1 scan per cycle (~1s), cached between requests
3. **OpenRouter**: 1 LLM call per segment (~2-5s), fallback chain helps
4. **SSE Broadcast**: Each connected client gets event (fan-out)

### Optimizations

- **Token caching**: Store.tokens kept fresh every scan cycle
- **Verification caching**: 10-minute TTL on BSC lookups
- **Deduplication**: 24-hour memory of consumed tips
- **Membase async**: Remember segment doesn't block response
- **LLM fallback chain**: Never fully blocked on one provider
- **Public/segments**: Static file serving (no re-generation)

### Limits

- **Max listeners**: Determined by server memory (1MB per SSE stream)
- **Max segments**: Limited by disk space in `public/segments/`
- **API quotas**: OpenRouter, ElevenLabs, Bitquery all have rate limits
- **BSC RPC**: Public RPC may have throttling

## Security Notes

### Secrets Management

- **Private key**: Never logged, only stored in env var
- **API keys**: Read from env, passed to external APIs, never exposed to client
- **Signer address**: Exposed in `/api/health` (intentional, public info)
- **Tip amounts**: Verified on-chain (user cannot lie about what they sent)

### Verification

- **BNB tips**: Verified via on-chain tx lookup (cannot be faked)
- **Deduplication**: txHash cache prevents replay attacks
- **Rate limiting**: Segment endpoint limits 1 per minute to prevent spam

### Potential Issues

- **Membase compromise**: DJ memory is stored in Unibase vault (external)
- **Bitquery quota**: If exceeded, falls back to cached tokens (stale data)
- **ElevenLabs quota**: If exceeded, entire segment generation fails
- **Private key exposure**: If `.env.local` leaked, signer compromised

## Testing

### Unit Tests (if needed)

- Persona rotation logic
- Coin of the Hour scoring algorithm
- Tip verification logic (mock BSC RPC)
- Membase serialization

### Integration Tests

- Full segment generation (LLM + TTS)
- Tip verification against testnet
- SSE stream connectivity
- Orchestrator loop timing

### Load Tests

- Multiple SSE clients (100+ listeners)
- Concurrent segment requests
- Rapid tip submissions

## Future Enhancements

1. **Database persistence**: Replace in-memory store with Supabase/PG
2. **Scheduled jobs**: External cron (GitHub Actions, EasyCron) to keep orchestrator running
3. **Analytics**: Track segment performance, tip amounts, listener counts
4. **Multi-chain**: Support Ethereum, Solana mainets
5. **Streaming payments**: Atomic per-word micropayments (x402 protocol)
6. **Voice cloning**: Custom persona voices via user recordings
7. **Real-time graph**: D3.js visualization of token prices during segments
8. **Governance**: DAO voting on persona rotation, segment topics
