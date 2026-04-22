import type { TokenTick } from "./types";

const ENDPOINT = "https://streaming.bitquery.io/graphql";

async function query<T = unknown>(q: string, variables?: Record<string, unknown>): Promise<T> {
  const token = process.env.BITQUERY_TOKEN;
  if (!token) throw new Error("NOT_IMPLEMENTED: waiting on BITQUERY_TOKEN");
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ query: q, variables }),
  });
  if (!res.ok) throw new Error(`Bitquery ${res.status}: ${await res.text()}`);
  const j = await res.json();
  if (j.errors) throw new Error(`Bitquery GraphQL: ${JSON.stringify(j.errors)}`);
  return j.data as T;
}

export async function fetchHotFourMemeLaunches(limit = 20): Promise<TokenTick[]> {
  const since = new Date(Date.now() - 30 * 60_000).toISOString();
  const q = `
    query FourMemeHot($limit: Int!, $since: DateTime!) {
      EVM(network: bsc, dataset: combined) {
        DEXTradeByTokens(
          limit: {count: $limit}
          orderBy: {descendingByField: "volumeUsd"}
          where: {
            Trade: {Dex: {ProtocolName: {in: ["fourmeme_v1","four_meme","fourmeme"]}}},
            Block: {Time: {since: $since}}
          }
        ) {
          volumeUsd: sum(of: Trade_Side_AmountInUSD)
          buyers: uniq(of: Transaction_From)
          trades: count
          Trade {
            Currency { Name Symbol SmartContract }
            PriceInUSD(maximum: Block_Time)
          }
          first: Block { Time(minimum: Block_Time) }
        }
      }
    }
  `;
  const data = await query<{ EVM: { DEXTradeByTokens: Array<{
    volumeUsd: string; buyers: string; trades: string;
    Trade: { Currency: { Name: string; Symbol: string; SmartContract: string }; PriceInUSD: number };
    first: { Time: string };
  }>}}>(q, { limit, since });

  const rows = data.EVM?.DEXTradeByTokens ?? [];
  const now = Date.now();
  return rows.map((r) => {
    const vol = Number(r.volumeUsd) || 0;
    const firstMs = new Date(r.first.Time).getTime();
    const price = Number(r.Trade.PriceInUSD) || undefined;
    return {
      address: r.Trade.Currency.SmartContract,
      symbol: r.Trade.Currency.Symbol || "???",
      name: r.Trade.Currency.Name || r.Trade.Currency.Symbol || "Unknown",
      bondingCurvePct: Math.min(99, Math.round((vol / 24000) * 100)),
      buyers24h: Number(r.buyers) || 0,
      ageMinutes: Math.max(1, Math.round((now - firstMs) / 60_000)),
      priceUsd: price,
      volumeUsd: Math.round(vol),
    } satisfies TokenTick;
  });
}
