# MemeCast

Real-time AI-driven DJ broadcast system for memecoin markets. 
Combines LLM-powered personas, on-chain tip verification, and live audio generation to create dynamic commentary on trending tokens from four.meme launches on BNB Chain.

## Features

- **LLM-Driven Personas**: Three personas (Degen, Analyst, Bard) with system prompts that generate contextual commentary on trending tokens
- **Real-Time Token Scanner**: Bitquery GraphQL integration polling four.meme DEX launches in the last 30 minutes
- **Audio Generation**: ElevenLabs TTS with persona-specific voice IDs and styling parameters
- **Personality Memory**: Membase integration for DJ memory recall across sessions to avoid repetition
- **On-Chain Tip Verification**: BNB transfer verification with retry logic, deduplication cache, and rate limiting
- **Agentic Minting**: Coin of the Hour selection algorithm and factory contract integration for autonomous token creation
- **Real-Time Feed**: Server-sent events (SSE) streaming segments, tips, and token ticks to connected clients
- **Orchestrator Loop**: Background task runner generating segments on a configurable interval with tip shoutout integration

## What Is This?

MemeCast is not a generic podcast player. It's a **live broadcast agent** that:

1. Scans for trending tokens on four.meme
2. Fetches recent context from DJ memory (Membase vault)
3. Assembles a prompt with current markets, pending tips, and persona system rules
4. Calls OpenRouter LLM (with fallback chain) to generate live commentary
5. Synthesizes audio via ElevenLabs
6. Broadcasts the segment via SSE to connected frontend clients
7. Remembers what it just said (to avoid repeating the same topics)
8. Verifies tip transactions on-chain and reads shoutouts on air

Each broadcast is stateful: personas rotate, tips queue up, memory compounds over time.

## Stack

- **Framework**: Next.js 16.2 (App Router) + TypeScript
- **LLM**: OpenRouter (Gemini 2.5 Flash) with fallback chain (DeepSeek, Llama 3.3)
- **Token Scanner**: Bitquery GraphQL API (four.meme DEX)
- **Memory**: Membase (Unibase) for persistent DJ recall
- **Audio**: ElevenLabs TTS (eleven_turbo_v2_5)
- **Blockchain**: Viem for BNB Chain interaction (signing, tip verification)
- **Chain**: BNB Smart Chain (mainnet 56, testnet 97)

## Environment Setup

Copy `.env.local` and configure all required keys:

```bash
# OpenRouter (required for LLM)
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_MODEL=google/gemini-2.5-flash  # optional, defaults to Gemini 2.5 Flash

# ElevenLabs (required for TTS)
ELEVENLABS_API_KEY=sk_...
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM  # optional, defaults to built-in ID

# Bitquery (required for token scanner)
BITQUERY_TOKEN=ory_at_...

# BNB Signing (required for agentic minting)
BNB_PRIVATE_KEY=0x...  # 32-byte hex private key (with or without 0x prefix)
BSC_RPC_URL=https://bsc-dataseed.bnbchain.org  # optional, defaults to public RPC

# Tip Verification (required to enable tips)
MEMECAST_TIP_RECIPIENT=0x...  # BNB address to receive tips
MEMECAST_MIN_TIP_BNB=0.0005  # optional, minimum tip amount
MEMECAST_BSC_CHAIN_ID=56  # optional, defaults to mainnet (56), use 97 for testnet
MEMECAST_ALLOW_UNVERIFIED_TIPS=1  # optional, allows tips without tx verification if set to 1

# Factory Contract (required for agentic minting)
FOURMEME_FACTORY_ADDRESS=0x...  # four.meme token factory on BNB Chain
FOURMEME_FACTORY_ABI='[{"name":"createToken","type":"function",...}]'  # JSON ABI for mint function
FOURMEME_FACTORY_MINT_FN=createToken  # optional, function name (defaults to createToken)

# Membase (optional, for persistent DJ memory)
MEMBASE_API_KEY=...
MEMBASE_NAMESPACE=memecast-dj  # optional
MEMBASE_ENDPOINT=https://hub.membase.unibase.com  # optional

# DGrid LLM Gateway (optional alternative to OpenRouter)
DGRID_API_KEY=...  # if provided, overrides OPENROUTER_API_KEY
DGRID_BASE_URL=https://api.dgrid.ai/v1  # optional

# Frontend
NEXT_PUBLIC_APP_URL=http://localhost:3000  # optional, used in LLM request headers

# Orchestrator Loop
MEMECAST_PERIOD_MS=240000  # optional, segment generation interval in ms (defaults to 4 minutes)
```

### Secrets Handling

All keys are read at runtime from environment variables. Never commit `.env.local`. For production:
- Use a secrets manager (Vercel Secrets, AWS Secrets Manager, etc.)
- Rotate keys regularly
- Monitor API usage in dashboards (OpenRouter, ElevenLabs, Bitquery)

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the frontend and start monitoring the backend.

## API Routes

### `GET /api/state`
Returns current backend state including personas, environment config, tip recipient, and chain ID.

**Response**:
```json
{
  "personas": [
    { "id": "degen", "name": "The Degen", "tagline": "high-risk high-reward", "color": "#FF6B6B" },
    { "id": "analyst", "name": "The Analyst", "tagline": "data-driven", "color": "#4ECDC4" },
    { "id": "bard", "name": "The Bard", "tagline": "storyteller", "color": "#FFE66D" }
  ],
  "segments": [...],
  "tips": [...],
  "tokens": [...],
  "pendingShoutouts": [...],
  "tipRecipient": "0x...",
  "chainId": 56,
  "env": {
    "bitquery": true,
    "openrouter": true,
    "elevenlabs": true,
    "tipRecipient": true
  }
}
```

### `GET /api/health`
Diagnostic endpoint showing system health, environment readiness, stats, and orchestrator status.

**Response**:
```json
{
  "ok": true,
  "t": 1713814200000,
  "env": {
    "bitquery": true,
    "openrouter": true,
    "elevenlabs": true,
    "tipRecipient": true,
    "bscRpc": true,
    "bnbSigner": true,
    "openrouterModel": "google/gemini-2.5-flash"
  },
  "signerAddress": "0x...",
  "chainId": 56,
  "tipRecipient": "0x...",
  "orchestrator": { "running": true },
  "stats": {
    "segments": 15,
    "tips": 8,
    "tokens": 42,
    "pendingShoutouts": 2,
    "listeners": 3,
    "lastSegmentAgeSec": 120,
    "lastScanAgeSec": 45
  }
}
```

### `GET /api/feed` (SSE)
Real-time event stream for frontend. Emits segment, tip, token, and ping events.

**Event types**:
- `segment`: New broadcast segment with transcript, audio URL, and featured tokens
- `tip`: New tip with sender, amount, message, and optional on-chain verification
- `token`: Token tick update with bonding curve %, buyer count, age, volume
- `ping`: Heartbeat (every 15 seconds)

**Client example**:
```javascript
const sse = new EventSource('/api/feed');
sse.addEventListener('message', (e) => {
  const event = JSON.parse(e.data);
  if (event.type === 'segment') {
    // play segment.audioUrl
    console.log(event.segment.transcript);
  }
});
```

### `POST /api/segment`
Trigger on-demand segment generation.

**Request**:
```json
{ "persona": "degen", "topics": ["governance", "airdrops"] }
```

**Response**:
```json
{
  "id": "x1y2z3-abc123",
  "createdAt": 1713814200000,
  "persona": "degen",
  "topics": ["governance"],
  "transcript": "...",
  "audioUrl": "/segments/x1y2z3-abc123.mp3",
  "durationSec": 45,
  "tokens": [...]
}
```

**Status codes**:
- `200`: Success
- `429`: Rate limited (one segment per minute)
- `503`: Missing env (Bitquery, OpenRouter, ElevenLabs)

### `POST /api/tip`
Submit a tip with optional on-chain BNB verification.

**Request**:
```json
{
  "sender": "alice.near",
  "amount": 0.1,
  "token": "BNB",
  "message": "love the degen vibes!",
  "txHash": "0x..."  // optional, required for on-chain verification
}
```

**Response** (success):
```json
{
  "id": "uuid...",
  "createdAt": 1713814200000,
  "sender": "alice.near",
  "amount": 0.1,
  "token": "BNB",
  "message": "love the degen vibes!",
  "txHash": "0x...",
  "verified": true,
  "shoutoutAt": null,
  "verification": {
    "ok": true,
    "from": "0x...",
    "to": "0x...",
    "valueBnb": 0.1,
    "blockNumber": 12345678,
    "confirmations": 10
  }
}
```

**Status codes**:
- `200`: Accepted
- `400`: Invalid sender, amount, or message
- `402`: Tip rejected (verification failed, mismatched recipient/sender)
- `409`: Duplicate transaction hash

### `GET /api/agentic-mint`
Preview the Coin of the Hour pick (no transaction).

**Response**:
```json
{
  "signer": true,
  "pick": {
    "token": { "symbol": "MOON", "name": "Moon Token", ... },
    "score": 4500,
    "reason": "vol $12000 · buyers 150 · bond 78%"
  }
}
```

### `POST /api/agentic-mint`
Mint the Coin of the Hour token. Requires `BNB_PRIVATE_KEY` and factory contract config.

**Request** (optional):
```json
{
  "name": "MemeCast MOON Echo",
  "symbol": "MCMOON",
  "metadataUri": "ipfs://...",
  "initialBuyBnb": "0.5"
}
```

**Response**:
```json
{
  "ok": true,
  "pick": { "token": {...}, "score": 4500, "reason": "..." },
  "mint": {
    "txHash": "0x...",
    "from": "0x...",
    "name": "MemeCast MOON Echo",
    "symbol": "MCMOON"
  }
}
```

**Status codes**:
- `200`: Mint transaction submitted
- `409`: No candidate tokens yet (scanner needs data)
- `501`: Signer or factory config missing
- `500`: Mint failed

### `GET /api/scanner`
Fetch and cache hot tokens from four.meme.

**Response**:
```json
{
  "tokens": [
    {
      "address": "0x...",
      "symbol": "MEME",
      "name": "Memecoin",
      "bondingCurvePct": 65,
      "buyers24h": 120,
      "ageMinutes": 18,
      "priceUsd": 0.000045,
      "volumeUsd": 8500
    }
  ],
  "fetchedAt": 1713814200000
}
```

**Status codes**:
- `200`: Scanner results
- `503`: Bitquery API key missing or down

### `POST /api/orchestrator`
Start the background segment generation loop (if not running).

**Response**:
```json
{ "ok": true, "running": true, "period": 240000 }
```

## Codebase Map

```
src/
├── app/
│   ├── api/
│   │   ├── health/route.ts          # System diagnostics
│   │   ├── state/route.ts           # Global state snapshot
│   │   ├── feed/route.ts            # SSE stream (segments, tips, tokens)
│   │   ├── segment/route.ts         # On-demand generation with rate limit
│   │   ├── tip/route.ts             # Tip submission + BNB verification
│   │   ├── scanner/route.ts         # Token scanner fetch
│   │   ├── agentic-mint/route.ts    # Coin of Hour pick & mint
│   │   ├── personas/route.ts        # Persona list (for debugging)
│   │   ├── cron/route.ts            # External cron entry point
│   │   └── orchestrator/route.ts    # Start/stop loop
│   └── page.tsx                     # Frontend entry (SSE client)
└── lib/
    ├── types.ts                     # TypeScript interfaces
    ├── store.ts                     # In-memory state (segments, tips, tokens)
    ├── bitquery.ts                  # Token scanner via Bitquery GraphQL
    ├── openrouter.ts                # LLM client with fallback chain
    ├── elevenlabs.ts                # TTS integration
    ├── membase.ts                   # DJ memory storage + recall
    ├── persona.ts                   # Persona definitions & system prompts
    ├── signer.ts                    # BNB wallet client setup
    ├── bsc.ts                       # BNB chain interaction & tip verification
    ├── agentic.ts                   # Coin of the Hour algorithm & minting
    ├── orchestrator.ts              # Background loop (timer + context)
    └── cleanup.ts                   # Segment pruning for memory
```

## Persona System

Three hardcoded personas with unique system prompts and voice IDs:

1. **Degen** (Red): High-risk bias, slang-heavy, hypes volatility
2. **Analyst** (Teal): Data-focused, metrics-driven, risk-aware
3. **Bard** (Gold): Narrative-driven, storytelling, musical references

Personas rotate by default in the orchestrator. Each segment tracks which persona spoke, and Membase stores memory tagged by persona to avoid repetition.

## x402 Payment Model (Tip System)

The tip endpoint implements BNB-based micropayments with optional on-chain verification:

1. **Submission**: Client posts sender name, message, and optional BNB txHash
2. **Verification** (optional): If `txHash` is provided, verify on-chain:
   - Recipient matches `MEMECAST_TIP_RECIPIENT`
   - Sender address matches (if provided)
   - Amount >= `MEMECAST_MIN_TIP_BNB`
   - Transaction succeeded on BSC
   - Deduplication cache prevents replay
3. **Queueing**: Tips with shoutouts are queued for broadcast on next segment
4. **Timeout**: Shoutout consumed after broadcast (no repeats)

Fallback: If verification fails but `MEMECAST_ALLOW_UNVERIFIED_TIPS=1`, tip is accepted without signature.

## Agentic Mint Mode

Autonomous token creation for the hottest memecoin:

1. **Scoring**: `score = volume * 0.6 + buyers * 50 + bondingCurvePct * 1000`
2. **Selection**: Coin of the Hour is top-ranked token in current scanner results
3. **Minting**: If `BNB_PRIVATE_KEY` and factory config present, sign and broadcast mint tx
4. **Auto-Broadcast**: Mint event emitted to all connected clients via SSE

Mint function signature is configurable via `FOURMEME_FACTORY_ABI` and `FOURMEME_FACTORY_MINT_FN`.

## Data Flow

```
Bitquery Scanner
      ↓
Token Ranking (buyerCount, volume, bondingCurve)
      ↓
LLM Agent (OpenRouter + fallback chain)
    System: Persona rules (degen/analyst/bard)
    User: Market snapshot + pending tips + memory
      ↓
ElevenLabs TTS (persona voice ID)
      ↓
SSE Broadcast to Frontend
      ↓
Membase Recall (next cycle avoids repeating topics)
```

**On the tip path**:
```
Client POST /api/tip
      ↓
Viem BSC Verification (retry + cache)
      ↓
Mark consumed in dedupe cache
      ↓
Store in tips array
      ↓
Queue shoutout for next segment
      ↓
LLM weaves shoutout into transcript
      ↓
TTS broadcasts shoutout on air
```

## Development Workflows

### Test Tip Verification (BNB Testnet)

1. Set `MEMECAST_BSC_CHAIN_ID=97` in `.env.local`
2. Get testnet BNB from [BNB faucet](https://www.bnbchain.org/en/testnet)
3. Send 0.0005 BNB to your `MEMECAST_TIP_RECIPIENT` address
4. Post to `/api/tip` with the tx hash
5. Check `/api/health` for `verified: true` in the tip

### Trigger On-Demand Segment

```bash
curl -X POST http://localhost:3000/api/segment \
  -H 'Content-Type: application/json' \
  -d '{"persona":"analyst","topics":["governance"]}'
```

### Start Orchestrator Loop

```bash
curl -X POST http://localhost:3000/api/orchestrator
```

Then check `/api/health` for `orchestrator.running: true`.

### Monitor in Real-Time

Open two terminals:

```bash
# Terminal 1: Stream events
curl http://localhost:3000/api/feed

# Terminal 2: Health checks every 5 seconds
watch -n 5 'curl -s http://localhost:3000/api/health | jq .stats'
```

## Troubleshooting

### "NOT_IMPLEMENTED: waiting on OPENROUTER_API_KEY"
Set `OPENROUTER_API_KEY` in `.env.local`. Get a key from [openrouter.ai](https://openrouter.ai).

### "NOT_IMPLEMENTED: BNB_PRIVATE_KEY missing"
Required for agentic minting. Set a 32-byte hex private key (with or without `0x` prefix).

### Tip verification fails with "tx not found on BSC"
- Ensure `MEMECAST_BSC_CHAIN_ID` matches the tx's chain (56 for mainnet, 97 for testnet)
- Check `BSC_RPC_URL` is responding
- Wait a few blocks for finality (tip endpoint retries up to 5 times)

### Segments not generating in orchestrator
- Check `/api/health` for `orchestrator.running: true`
- Look for console errors: `npm run dev` should show `[orchestrator]` logs
- Ensure `BITQUERY_TOKEN` is valid (scanner must have data)

### Audio URLs 404
ElevenLabs files are cached in `public/segments/`. Check:
```bash
ls -la public/segments/
```

If files exist but still 404, ensure Next.js is serving static files from `public/`.

## Bounties & Production

MemeCast currently targets **BNB Chain**. Potential bounties and integrations:

- **x402 Protocol**: Implement true micropayment signing (current: just tips)
- **BNB Testnet Rewards**: Deploy to testnet and claim faucet rewards
- **four.meme Integration**: Official partnership for referral revenue
- **DeFi Protocols**: Shoutouts for vault deposits, swaps, liquidations
- **Governance Votes**: Real-time commentary on DAO proposals

## Production Deployment

For Vercel or similar serverless:

1. Set all env vars in deployment settings (never commit `.env.local`)
2. Increase `maxDuration` in Next.js config if needed for long orchestrator cycles
3. Use persistent storage (Membase, Supabase) for state across function invocations
4. Monitor OpenRouter, ElevenLabs, and Bitquery quotas
5. Set up alerting for orchestrator failures

## License

Proprietary. Part of the four.meme ecosystem.
