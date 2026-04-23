# MemeCast — Hackathon Submission

## Project Overview

MemeCast is a **real-time AI-powered broadcast system** for memecoin markets. It autonomously scans trending tokens on four.meme (BNB Chain), generates contextual commentary via LLM personas, synthesizes audio with ElevenLabs TTS, and streams everything live to connected listeners through Server-Sent Events. Listeners can send verified on-chain tips (BNB) with shoutout messages that get read on air in the next broadcast segment.

## Problem Statement

Memecoin markets move fast and are flooded with noise. Traders need:
1. **Real-time signal** on what's hot right now
2. **Contextual analysis** beyond raw numbers
3. **Ambient consumption** — audio they can listen to while trading
4. **Trustless engagement** — tip the DJ and get your message read, verified on-chain

MemeCast solves all four by combining live token scanning, LLM commentary with persistent memory, audio synthesis, and on-chain micropayments into a single live broadcast experience.

## Key Features

| Feature | Description |
|---------|-------------|
| **Live Token Scanner** | Bitquery GraphQL polls four.meme DEX launches every 30 minutes, ranking by volume, buyer count, and bonding curve progress |
| **AI Persona System** | Three rotating personas (Degen, Analyst, Bard) with distinct system prompts, voice IDs, and commentary styles |
| **Audio Broadcast** | ElevenLabs TTS converts commentary to MP3 with persona-specific voice styling |
| **On-Chain Tips** | BNB tips with tx verification, deduplication, and shoutout queueing |
| **Agentic Minting** | Autonomous "Coin of the Hour" token creation via factory contract |
| **DJ Memory** | Membase integration prevents topic repetition across broadcast sessions |
| **Real-Time Feed** | SSE streams segments, tips, and token ticks to all connected clients |

## Architecture Highlights

```
Bitquery Scanner → LLM (OpenRouter + fallback) → ElevenLabs TTS → SSE Broadcast
                                      ↑
                              Membase Memory + Tips Queue
```

- **Next.js 16.2** App Router with TypeScript
- **OpenRouter** with model fallback chain (Gemini 2.5 Flash → DeepSeek → Llama 3.3)
- **Bitquery GraphQL** for live four.meme token data
- **ElevenLabs** eleven_turbo_v2_5 for fast TTS
- **Viem** for BNB Chain signing, tip verification, and contract interaction
- **Membase (Unibase)** for persistent DJ memory recall

## Technical Complexity

1. **Multi-modal pipeline**: Token scan → LLM generation → TTS synthesis → audio file serving → SSE push. Each stage has independent failure modes and retry logic.
2. **On-chain verification**: Tips are verified against BSC transactions with retry logic, deduplication cache, and amount validation.
3. **Persona rotation with memory**: Three personas cycle through broadcasts, and Membase stores what was said to avoid repetition.
4. **Orchestrator loop**: Background timer coordinates the entire pipeline on a configurable interval (default 4 minutes).
5. **LLM fallback chain**: If the primary model fails, DeepSeek and Llama are tried automatically.

## Live Endpoints

| Endpoint | Purpose |
|----------|---------|
| `GET /api/feed` | SSE stream (segments, tips, tokens, pings) |
| `GET /api/health` | System diagnostics, env readiness, stats |
| `GET /api/state` | Full state snapshot |
| `POST /api/segment` | Trigger on-demand broadcast segment |
| `POST /api/tip` | Submit tip + BNB tx verification |
| `POST /api/agentic-mint` | Mint "Coin of the Hour" token |

## Bounties & Tracks

This project is designed for:
- **BNB Chain** track — full native integration with four.meme DEX, BNB tips, and factory contract minting
- **AI x Blockchain** — LLM-generated commentary with on-chain economic incentives (tips)
- **Real-time/Web3 Social** — live audio broadcast with token-gated engagement

## Demo Flow

1. Open the frontend at `http://localhost:3000`
2. The orchestrator is already running — check `/api/health` for stats
3. Listen to the SSE feed at `/api/feed` — segments arrive every ~4 minutes with audio URLs
4. Submit a tip via the frontend or `POST /api/tip` with a BNB tx hash
5. The DJ will read your shoutout in the next segment
6. Trigger an on-demand segment with `POST /api/segment` (rate limited 1/min)

## Team

- **Solo builder** — AI-assisted development with OpenCode

## Repositories

- Frontend + Backend: `src/app/` (Next.js routes + React components)
- Core Logic: `src/lib/` (scanner, LLM client, TTS, verification, orchestrator)

## Acknowledgments

- four.meme for the memecoin launchpad data
- Bitquery for GraphQL DEX indexing
- OpenRouter for multi-model LLM access
- ElevenLabs for real-time voice synthesis
- Membase (Unibase) for persistent memory storage
