# MemeCast — Build Spec (HACKATHON, 2h deadline)

## What we're building
**MemeCast**: 24/7 autonomous AI radio/VJ for BNB-chain memecoins on four.meme. Monitors new launches, whale moves, KOL tweets. Every 3-5 min, an AI "DJ persona" generates a live audio segment (script + TTS) with chart visuals. Viewers tip meme coins → AI reads shoutouts on-air. "Coin of the hour" auto-minted via four.meme Agentic Mode.

## Why this wins
- **0/131 submissions** use audio/streaming as core UX — huge differentiation
- **Community vote (30%)** loves viral, sticky, shareable UX
- **Hits 3 bounties**: DGrid (LLM gateway), Unibase (persistent narrative memory), Pieverse (x402 tip payments)
- Demo-feasible in 2h

## Stack (non-negotiable)
- **Next.js 16 App Router** (already scaffolded at `/Users/kamal/Desktop/fourmeme/memecast`)
- **Tailwind** for UI
- **OpenRouter** for LLM (`OPENROUTER_API_KEY`, model `anthropic/claude-sonnet-4.6` or `openai/gpt-4o`)
- **ElevenLabs** TTS (`ELEVENLABS_API_KEY`) — endpoint `/v1/text-to-speech/{voice_id}` → mp3
- **Bitquery four.meme API** for live chain data (`BITQUERY_TOKEN`) — GraphQL endpoint `https://streaming.bitquery.io/graphql`
- Production code only. NO mocks. If a key is missing, throw `NOT_IMPLEMENTED: waiting on X`.
- Secrets live in `.env.local`. User pastes them; agents never ask or log.

## Architecture
```
/src
  /app
    page.tsx                 → landing + live player + segment feed
    /studio/page.tsx         → DJ persona picker, stream controls
    /api
      /scanner/route.ts      → GET: pull hottest four.meme launches last 15m (Bitquery)
      /segment/route.ts      → POST: { topics[] } → LLM script → ElevenLabs TTS → returns mp3 url + transcript
      /feed/route.ts         → GET: SSE stream of latest segments + chain events
      /tip/route.ts          → POST: { sender, amount, token, message } → queue shoutout (stub x402 webhook)
  /lib
    bitquery.ts              → four.meme queries (new tokens, trades, bonding curve progress)
    openrouter.ts            → chat completion helper
    elevenlabs.ts            → tts helper → Blob storage or /public/segments
    persona.ts               → 3 personas (Degen DJ, Analyst, Chaos Bard) → system prompts
    store.ts                 → in-memory queue (Map) of segments for SSE
/public
  /segments                  → cached mp3s
```

## UI requirements
- **Dark, neon, Bloomberg-meets-Twitch** aesthetic
- Big central **Now Playing** audio player with waveform + current transcript ticker
- Left panel: **Live ticker** of four.meme new tokens (symbol, bonding curve %, buyers, age)
- Right panel: **Tip + Shoutout** form + recent shoutouts
- Top bar: persona selector, "on air" pulse, listener count (fake OK for demo)

## Persona prompts (lib/persona.ts)
- **DegenDJ**: trash-talking crypto-bro DJ, rhyming, hype
- **Analyst**: calm Bloomberg-anchor explaining the hot token fundamentals
- **ChaosBard**: Shakespearean dramatic narrator

Each segment: 60-90 sec script. LLM output = SSML-friendly text (use pauses via natural punctuation).

## Build order (parallel streams)
**Stream A — Frontend/UI (Pentagon Agent A)**
1. Hero + Studio pages with placeholder hooks
2. Live player + segment feed SSE consumer
3. Tip form + shoutout panel
4. Chain ticker panel
5. Polish (Tailwind neon, animations, responsive)

**Stream B — Backend/AI (Pentagon Agent B)**
1. `lib/bitquery.ts` four.meme queries (bonding curve / new tokens / OHLC)
2. `lib/openrouter.ts` + persona prompts
3. `lib/elevenlabs.ts` TTS
4. `/api/scanner`, `/api/segment`, `/api/feed` (SSE), `/api/tip` routes
5. Orchestrator cron loop (every 4 min: scan → synthesize → TTS → broadcast)

## Shell note (CRITICAL)
User's zsh has a broken `nvm` shim. ALWAYS prefix bash commands:
```
bash -c 'export PATH="/Users/kamal/.nvm/versions/node/v22.22.1/bin:$PATH"; <your command>'
```

## Env file
Create `/Users/kamal/Desktop/fourmeme/memecast/.env.local.example`:
```
OPENROUTER_API_KEY=
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
BITQUERY_TOKEN=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Done =
- `npm run dev` boots at :3000 with neon UI
- Live four.meme ticker showing real recent launches from Bitquery
- Clicking "Generate Segment" runs the full pipeline → plays a real mp3 in the browser
- SSE feed auto-pushes new segments every 4 min
- Tip form POSTs, shoutout appears
- Committed to git, README with demo instructions + Loom link slot

## Submission deliverables
- GitHub public repo
- 90-second demo video (record with QuickTime)
- DoraHacks submission (text + screenshot) at https://dorahacks.io/hackathon/fourmemeaisprint/buidl
