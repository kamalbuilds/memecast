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

export async function verifyBnbTip(
  txHash: string,
  expected: { to?: string; minBnb?: number; sender?: string },
): Promise<TipVerification> {
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) return { ok: false, reason: "invalid tx hash format" };
  const c = client();
  const hash = txHash as Hex;
  const [tx, receipt] = await Promise.all([
    c.getTransaction({ hash }).catch(() => null),
    c.getTransactionReceipt({ hash }).catch(() => null),
  ]);
  if (!tx || !receipt) return { ok: false, reason: "tx not found on BSC" };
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

  const head = await c.getBlockNumber().catch(() => receipt.blockNumber);
  const confirmations = Number(head - receipt.blockNumber);
  return { ok: true, from, to, valueBnb, blockNumber: receipt.blockNumber, confirmations };
}
