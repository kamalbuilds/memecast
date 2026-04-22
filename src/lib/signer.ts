import { privateKeyToAccount } from "viem/accounts";
import { createWalletClient, http, type Hex, type WalletClient } from "viem";
import { bsc } from "viem/chains";

const RPC = process.env.BSC_RPC_URL ?? "https://bsc-dataseed.bnbchain.org";

function rawKey(): Hex | null {
  const raw = process.env.BNB_PRIVATE_KEY?.trim();
  if (!raw) return null;
  const hex = raw.startsWith("0x") ? raw : `0x${raw}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(hex)) return null;
  return hex as Hex;
}

export function hasSigner(): boolean {
  return rawKey() !== null;
}

export function signerAddress(): string | null {
  const pk = rawKey();
  if (!pk) return null;
  return privateKeyToAccount(pk).address;
}

export function walletClient(): WalletClient {
  const pk = rawKey();
  if (!pk) throw new Error("NOT_IMPLEMENTED: BNB_PRIVATE_KEY missing");
  const account = privateKeyToAccount(pk);
  return createWalletClient({ account, chain: bsc, transport: http(RPC) });
}
