import { createPublicClient, http, formatEther, type Hex } from "viem";
import { bsc } from "viem/chains";

const RPC = process.env.BSC_RPC_URL ?? "https://bsc-dataseed.bnbchain.org";

let cached: ReturnType<typeof createPublicClient> | null = null;
function client() {
  if (!cached) cached = createPublicClient({ chain: bsc, transport: http(RPC) });
  return cached;
}

export type TipVerification = {
  ok: boolean;
  reason?: string;
  from?: string;
  to?: string;
  valueBnb?: number;
  blockNumber?: bigint;
  confirmations?: number;
};

const TTL_MS = 10 * 60 * 1000;
const verifyCache = new Map<string, { at: number; result: TipVerification }>();
const seenHashes = new Map<string, number>();

export function markTipConsumed(txHash: string) {
  seenHashes.set(txHash.toLowerCase(), Date.now());
}
export function isTipConsumed(txHash: string): boolean {
  const at = seenHashes.get(txHash.toLowerCase());
  if (!at) return false;
  if (Date.now() - at > 24 * 60 * 60 * 1000) {
    seenHashes.delete(txHash.toLowerCase());
    return false;
  }
  return true;
}

async function fetchWithRetry(hash: Hex) {
  const c = client();
  const delays = [0, 800, 1600, 3200, 5000];
  let lastErr: unknown = null;
  for (const d of delays) {
    if (d) await new Promise((r) => setTimeout(r, d));
    try {
      const [tx, receipt] = await Promise.all([
        c.getTransaction({ hash }).catch(() => null),
        c.getTransactionReceipt({ hash }).catch(() => null),
      ]);
      if (tx && receipt) return { tx, receipt };
      lastErr = new Error("tx or receipt missing");
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr ?? new Error("fetch failed");
}

export async function verifyBnbTip(
  txHash: string,
  expected: { to?: string; minBnb?: number; sender?: string },
): Promise<TipVerification> {
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) return { ok: false, reason: "invalid tx hash format" };
  const key = txHash.toLowerCase();
  const hit = verifyCache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.result;

  const hash = txHash as Hex;
  let tx: Awaited<ReturnType<ReturnType<typeof client>["getTransaction"]>> | null = null;
  let receipt: Awaited<ReturnType<ReturnType<typeof client>["getTransactionReceipt"]>> | null = null;
  try {
    const r = await fetchWithRetry(hash);
    tx = r.tx;
    receipt = r.receipt;
  } catch {
    /* fallthrough */
  }
  if (!tx || !receipt) {
    const res: TipVerification = { ok: false, reason: "tx not found on BSC" };
    verifyCache.set(key, { at: Date.now(), result: res });
    return res;
  }
  if (receipt.status !== "success") return { ok: false, reason: "tx reverted" };

  const valueBnb = Number(formatEther(tx.value));
  const from = tx.from.toLowerCase();
  const to = (tx.to ?? "").toLowerCase();

  if (expected.to && to !== expected.to.toLowerCase()) {
    return { ok: false, reason: `recipient mismatch: ${to} != ${expected.to}`, from, to, valueBnb };
  }
  if (expected.sender && from !== expected.sender.toLowerCase()) {
    return { ok: false, reason: `sender mismatch: ${from} != ${expected.sender}`, from, to, valueBnb };
  }
  if (expected.minBnb !== undefined && valueBnb + 1e-9 < expected.minBnb) {
    return { ok: false, reason: `amount too low: ${valueBnb} < ${expected.minBnb}`, from, to, valueBnb };
  }

  const c = client();
  const head = await c.getBlockNumber().catch(() => receipt.blockNumber);
  const confirmations = Number(head - receipt.blockNumber);
  const res: TipVerification = { ok: true, from, to, valueBnb, blockNumber: receipt.blockNumber, confirmations };
  verifyCache.set(key, { at: Date.now(), result: res });
  return res;
}
