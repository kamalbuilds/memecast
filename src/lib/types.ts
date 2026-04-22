export type PersonaId = "degen" | "analyst" | "bard";

export interface Persona {
  id: PersonaId;
  name: string;
  tagline: string;
  color: string;
  voiceId?: string;
}

export interface TokenTick {
  address: string;
  symbol: string;
  name: string;
  bondingCurvePct: number;
  buyers24h: number;
  ageMinutes: number;
  priceUsd?: number;
  marketCapUsd?: number;
  volumeUsd?: number;
}

export interface Segment {
  id: string;
  createdAt: number;
  persona: PersonaId;
  topics: string[];
  transcript: string;
  audioUrl: string;
  durationSec?: number;
  tokens?: TokenTick[];
}

export interface Tip {
  id: string;
  createdAt: number;
  sender: string;
  amount: number;
  token: string;
  message: string;
  txHash?: string;
  shoutoutAt?: number;
  verified?: boolean;
}

export type FeedEvent =
  | { type: "segment"; segment: Segment }
  | { type: "tip"; tip: Tip }
  | { type: "token"; token: TokenTick }
  | { type: "ping"; t: number };
