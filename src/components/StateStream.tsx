"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import type { FeedEvent, Persona, TokenTick, Segment, Tip } from "@/lib/types";

interface StateStreamContextType {
  isListening: boolean;
  persona: Persona | null;
  tokens: TokenTick[];
  segments: Segment[];
  tips: Tip[];
  tipRecipient: string | null;
  chainId: number;
  error: string | null;
}

const StateStreamContext = createContext<StateStreamContextType | undefined>(undefined);

export function StateStreamProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StateStreamContextType>({
    isListening: false,
    persona: null,
    tokens: [],
    segments: [],
    tips: [],
    tipRecipient: null,
    chainId: 56,
    error: null,
  });

  useEffect(() => {
    let eventSource: EventSource | null = null;
    let retryTimeout: NodeJS.Timeout | null = null;

    const initializeStream = async () => {
      try {
        // Fetch initial state
        const stateRes = await fetch("/api/state");
        if (!stateRes.ok) {
          throw new Error(`Failed to fetch initial state: ${stateRes.status}`);
        }

        const stateData = await stateRes.json();

        // Handle persona being either an object or just an ID string
        const personaData = typeof stateData.persona === "string"
          ? { id: stateData.persona, name: stateData.persona, tagline: "", color: "#666" }
          : stateData.persona;

        setState((prev) => ({
          ...prev,
          persona: personaData || null,
          tokens: stateData.tokens || [],
          segments: stateData.segments || [],
          tips: stateData.tips || [],
          tipRecipient: stateData.tipRecipient || null,
          chainId: stateData.chainId || 56,
          isListening: true,
          error: null,
        }));

        // Open SSE stream
        eventSource = new EventSource("/api/feed");

        eventSource.addEventListener("message", (event) => {
          try {
            const feedEvent: FeedEvent = JSON.parse(event.data);

            setState((prev) => {
              switch (feedEvent.type) {
                case "token":
                  return {
                    ...prev,
                    tokens: [
                      feedEvent.token,
                      ...prev.tokens.filter((t) => t.address !== feedEvent.token.address),
                    ].slice(0, 50),
                  };
                case "segment":
                  if (prev.segments.some((s) => s.id === feedEvent.segment.id)) return prev;
                  return {
                    ...prev,
                    segments: [feedEvent.segment, ...prev.segments].slice(0, 10),
                  };
                case "tip":
                  if (prev.tips.some((t) => t.id === feedEvent.tip.id)) return prev;
                  return {
                    ...prev,
                    tips: [feedEvent.tip, ...prev.tips].slice(0, 20),
                  };
                case "ping":
                  return prev;
                default:
                  return prev;
              }
            });
          } catch (err) {
            console.error("Failed to parse feed event:", err);
          }
        });

        eventSource.onerror = () => {
          setState((prev) => ({
            ...prev,
            isListening: false,
            error: "Stream disconnected. Retrying...",
          }));
          eventSource?.close();
          // Auto-retry after 3 seconds
          retryTimeout = setTimeout(() => {
            initializeStream();
          }, 3000);
        };
      } catch (err) {
        setState((prev) => ({
          ...prev,
          isListening: false,
          error: err instanceof Error ? err.message : "Unknown error",
        }));
        // Auto-retry after 5 seconds on error
        retryTimeout = setTimeout(() => {
          initializeStream();
        }, 5000);
      }
    };

    initializeStream();

    return () => {
      if (eventSource) {
        eventSource.close();
      }
      if (retryTimeout) {
        clearTimeout(retryTimeout);
      }
    };
  }, []);

  return (
    <StateStreamContext.Provider value={state}>
      {children}
    </StateStreamContext.Provider>
  );
}

export function useStateStream() {
  const context = useContext(StateStreamContext);
  if (!context) {
    throw new Error("useStateStream must be used within StateStreamProvider");
  }
  return context;
}
