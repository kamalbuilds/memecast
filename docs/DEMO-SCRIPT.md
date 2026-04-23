# MemeCast — Hackathon Demo Script (2:30)

> **Total runtime**: 150 seconds  
> **Pacing**: Steady, no rushing. Pause at each screen transition.  
> **Setup before demo**: Dev server running, orchestrator started, at least one segment pre-generated, one tip pre-queued.

---

## 1. Hook (0:00–0:15) — 15 seconds

**[SLIDE: Black screen → single line appears]**

> Memecoin markets launch hundreds of tokens an hour.  
> No filter. No commentary. No way to keep up.

**[ON-SCREEN: Fast-scrolling four.meme token feed — blur of symbols, bonding curves, prices]**

> Retail traders stare at raw DEX feeds and guess.  
> There's no live audio layer — no one telling you what's happening right now.

**[PAUSE 1 beat]**

> Until now.

---

## 2. What MemeCast Is (0:15–0:35) — 20 seconds

**[SLIDE: MemeCast logo + tagline]**

> MemeCast is a live AI radio show for memecoins.

**[ON-SCREEN: Architecture diagram — scanner → LLM → TTS → SSE → listener]**

> It scans trending tokens on four.meme via Bitquery, generates commentary through three rotating personas — Degen, Analyst, Bard — using OpenRouter LLMs, synthesizes audio with ElevenLabs, and streams it live to listeners.

**[B-ROLL: Close-up of persona cards rotating on the frontend]**

> Listeners tip BNB on-chain to get shoutouts read on air.  
> And the top token each hour gets autonomously minted via four.meme's factory contract.

---

## 3. Demo Walkthrough (0:35–1:35) — 60 seconds

### 3a. Live Broadcast (0:35–0:50)

**[ACTION: Open browser to localhost:3032]**

> Here's the live dashboard. The orchestrator is running — segments generate every four minutes.

**[ON-SCREEN: Green "Live" indicator pulsing, audio player visible]**

> Click play — you're hearing the Degen persona react to a token that launched twelve minutes ago.

**[SPEAKER CUE: Let 3–4 seconds of audio play. Don't talk over it.]**

### 3b. Token Scroll (0:50–1:00)

**[ACTION: Scroll to Hot Tokens section]**

> Below the player, the token scroll shows what Bitquery found — symbol, bonding curve percentage, buyer count, volume.

**[ON-SCREEN: Token rows with bonding curve bars, buyer counts]**

> These are real four.meme launches, ranked by our scoring algorithm — volume times zero-point-six, plus buyers times fifty, plus bonding curve times a thousand.

### 3c. Tip + On-Chain Verification (1:00–1:20)

**[ACTION: Scroll to Tip form, fill in fields]**

> Now I'll send a tip. Enter a name, amount, message, and paste the BNB transaction hash.

**[ON-SCREEN: Tip form — sender "demo", 0.001 BNB, message "shoutout to the degens", txHash pasted]**

> Behind the scenes, Viem verifies this tx on BNB Chain — recipient matches, amount meets minimum, tx succeeded, not replayed.

**[ACTION: Submit tip → "Verified" badge appears]**

> Verified on-chain. The shoutout is now queued for the next segment.

### 3d. Shoutout Read On Air (1:20–1:28)

**[ACTION: Wait for next segment or trigger POST /api/segment]**

> Trigger an on-demand segment now — the LLM receives the pending shoutout and weaves it into the commentary naturally.

**[ON-SCREEN: New segment card appears with transcript containing the tip message]**

> "Big shoutout to demo who sent point-zero-zero-one BNB — the degens appreciate you."

### 3e. Coin of the Hour Mint (1:28–1:35)

**[ACTION: Click "Mint Coin of the Hour" button]**

> The scoring algorithm picks the top token. Click mint — the factory contract is called on BNB Chain via our signer.

**[ON-SCREEN: Mint result — txHash, token name, symbol]**

> Transaction submitted. MemeCast just autonomously minted a token.

---

## 4. How It's Built (1:35–2:05) — 30 seconds

**[SLIDE: Stack diagram]**

> Next.js 16 App Router with Server-Sent Events for real-time push.  
> OpenRouter for LLM — Gemini 2.5 Flash by default, with automatic fallback to DeepSeek then Llama 3.3.  
> ElevenLabs TTS with persona-specific voice IDs and styling parameters.  
> Viem for on-chain BNB tip verification — five retries with exponential backoff, deduplication cache, 24-hour replay protection.  
> Unibase Membase for DJ memory — the personas remember what they said and avoid repeating.  
> DGrid LLM gateway as an alternative inference path.  
> And four.meme Agentic Mode for autonomous minting via factory contract.

**[SPEAKER CUE: Deliver at conversational speed. Don't rush the stack list.]**

---

## 5. Why It Matters (2:05–2:20) — 15 seconds

**[SLIDE: Two-line comparison]**

> Before MemeCast: raw DEX feed, no filter, no audio, no engagement loop.  
> After: ambient discovery layer — listen while you trade, tip to participate, watch the AI act on-chain.

**[PAUSE 1 beat]**

> This is the first live AI broadcast tied directly to on-chain memecoin launches. The commentary isn't detached — it's reading the chain and writing back to it.

---

## 6. Call to Action (2:20–2:30) — 10 seconds

**[SLIDE: Repo URL + live URL]**

> Repo is at [GITHUB_URL].  
> Live demo is at [LIVE_URL].  
> Fork it, add your own persona, plug in your API keys, and start broadcasting.

**[ON-SCREEN: QR code linking to repo]**

> MemeCast — live AI radio for memecoins.

---

## Demo Checklist (Pre-Flight)

| Item | How to Verify |
|------|---------------|
| Dev server running | `curl localhost:3032/api/health` → `ok: true` |
| Orchestrator started | `curl -X POST localhost:3032/api/orchestrator` |
| At least 1 segment exists | `curl localhost:3032/api/state` → `segments.length > 0` |
| Scanner has tokens | `curl localhost:3032/api/state` → `tokens.length > 0` |
| Pre-queued tip (optional) | `curl -X POST localhost:3032/api/tip -d '{"sender":"presenter","amount":0.001,"token":"BNB","message":"demo shoutout"}'` |
| Audio plays in browser | Open frontend, click play on segment |
| Mint signer configured | `curl localhost:3032/api/health` → `bnbSigner: true` |

## Fallback Plan

| What breaks | Fallback |
|-------------|----------|
| No segments generating | Use pre-recorded audio file, show transcript |
| Bitquery down | Cached tokens still show in scroll |
| ElevenLabs quota exceeded | Show transcript only, explain audio is rate-limited |
| BSC RPC slow | Show tip form submission, skip verification wait |
| Browser won't play audio | Read transcript aloud, point to audio URL in network tab |
