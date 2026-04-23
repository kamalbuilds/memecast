import type { FeedEvent, PersonaId, Segment, Tip, TokenTick } from "./types";

type Listener = (e: FeedEvent) => void;

class Store {
  segments: Segment[] = [];
  tips: Tip[] = [];
  tokens: TokenTick[] = [];
  persona: PersonaId = "degen";
  onAir = true;
  listenersCount = 42;
  listeners = new Set<Listener>();
  lastScanAt = 0;
  lastSegmentAt = 0;
  pendingShoutouts: Tip[] = [];

  subscribe(l: Listener) {
    this.listeners.add(l);
    this.listenersCount = Math.max(this.listenersCount, this.listeners.size + 41);
    return () => {
      this.listeners.delete(l);
    };
  }

  emit(e: FeedEvent) {
    for (const l of this.listeners) {
      try { l(e); } catch {}
    }
  }

  addSegment(s: Segment) {
    if (this.segments.some((x) => x.id === s.id)) return;
    this.segments.unshift(s);
    this.segments = this.segments.slice(0, 50);
    this.lastSegmentAt = Date.now();
    this.emit({ type: "segment", segment: s });
  }

  addTip(t: Tip) {
    if (this.tips.some((x) => x.id === t.id)) return;
    this.tips.unshift(t);
    this.tips = this.tips.slice(0, 100);
    this.pendingShoutouts.push(t);
    this.emit({ type: "tip", tip: t });
  }

  drainShoutouts(): Tip[] {
    const out = this.pendingShoutouts.slice();
    this.pendingShoutouts = [];
    for (const t of out) t.shoutoutAt = Date.now();
    return out;
  }

  setTokens(list: TokenTick[]) {
    this.tokens = list;
    this.lastScanAt = Date.now();
    for (const t of list.slice(0, 5)) this.emit({ type: "token", token: t });
  }

  setPersona(id: PersonaId) {
    this.persona = id;
  }

  snapshot() {
    return {
      segments: this.segments.slice(0, 20),
      tips: this.tips.slice(0, 20),
      tokens: this.tokens.slice(0, 30),
      persona: this.persona,
      onAir: this.onAir,
      listeners: this.listenersCount,
      lastScanAt: this.lastScanAt,
      lastSegmentAt: this.lastSegmentAt,
    };
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __memecast_store: Store | undefined;
}

export const store: Store = globalThis.__memecast_store ?? (globalThis.__memecast_store = new Store());
