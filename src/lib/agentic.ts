import { parseEther, type Abi, type Hex } from "viem";
import { walletClient, hasSigner, signerAddress } from "./signer";
import { store } from "./store";
import type { TokenTick } from "./types";

export type CoinOfTheHour = {
  token: TokenTick;
  score: number;
  reason: string;
};

export function pickCoinOfTheHour(): CoinOfTheHour | null {
  const toks = store.tokens;
  if (!toks.length) return null;
  let best: CoinOfTheHour | null = null;
  for (const t of toks) {
    const vol = Number(t.volumeUsd ?? 0);
    const buyers = Number(t.buyers24h ?? 0);
    const bond = Number(t.bondingCurvePct ?? 0);
    const score = vol * 0.6 + buyers * 50 + bond * 1000;
    if (!best || score > best.score) {
      best = {
        token: t,
        score,
        reason: `vol $${Math.round(vol)} · buyers ${buyers} · bond ${bond}%`,
      };
    }
  }
  return best;
}

type MintParams = {
  name: string;
  symbol: string;
  metadataUri?: string;
  initialBuyBnb?: string;
};

export async function mintCoinOfTheHour(params: MintParams): Promise<{ txHash: Hex; from: string }> {
  if (!hasSigner()) {
    throw new Error("NOT_IMPLEMENTED: BNB_PRIVATE_KEY missing — cannot sign mint tx");
  }
  const factory = process.env.FOURMEME_FACTORY_ADDRESS as `0x${string}` | undefined;
  const abiRaw = process.env.FOURMEME_FACTORY_ABI;
  const fnName = process.env.FOURMEME_FACTORY_MINT_FN ?? "createToken";
  if (!factory || !/^0x[a-fA-F0-9]{40}$/.test(factory)) {
    throw new Error(
      "NOT_IMPLEMENTED: FOURMEME_FACTORY_ADDRESS missing. Set the four.meme launchpad factory contract address in .env.local."
    );
  }
  if (!abiRaw) {
    throw new Error(
      "NOT_IMPLEMENTED: FOURMEME_FACTORY_ABI missing. Paste JSON ABI fragment for the mint function (e.g. createToken(string,string,string)) into .env.local as FOURMEME_FACTORY_ABI."
    );
  }
  let abi: Abi;
  try {
    abi = JSON.parse(abiRaw) as Abi;
  } catch {
    throw new Error("NOT_IMPLEMENTED: FOURMEME_FACTORY_ABI is not valid JSON");
  }

  const wallet = walletClient();
  const account = wallet.account!;
  const value = params.initialBuyBnb ? parseEther(params.initialBuyBnb as `${number}`) : BigInt(0);

  const txHash = await wallet.writeContract({
    address: factory,
    abi,
    functionName: fnName,
    args: [params.name, params.symbol, params.metadataUri ?? ""],
    account,
    chain: wallet.chain,
    value,
  });

  return { txHash, from: signerAddress() ?? account.address };
}
