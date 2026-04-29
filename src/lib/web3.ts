import { BrowserProvider, JsonRpcProvider, Wallet, type Signer } from "ethers";
import type { Chain } from "./chains";

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      on?: (event: string, cb: (...args: unknown[]) => void) => void;
      removeListener?: (event: string, cb: (...args: unknown[]) => void) => void;
      isMetaMask?: boolean;
    };
  }
}

export type WalletConnection = {
  kind: "injected" | "rpc";
  address: string;
  chainId: number;
  signer: Signer;
};

export async function connectInjected(): Promise<WalletConnection> {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("No injected wallet found. Install MetaMask or use the RPC + private key option.");
  }
  const provider = new BrowserProvider(window.ethereum as unknown as ConstructorParameters<typeof BrowserProvider>[0]);
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const network = await provider.getNetwork();
  return {
    kind: "injected",
    address,
    chainId: Number(network.chainId),
    signer,
  };
}

export async function connectRpc(rpcUrl: string, privateKey: string, chain: Chain): Promise<WalletConnection> {
  if (!rpcUrl) throw new Error("RPC URL is required");
  if (!privateKey || privateKey.length < 64) throw new Error("Private key looks invalid");
  const normalisedKey = privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`;
  const provider = new JsonRpcProvider(rpcUrl, chain.id);
  const wallet = new Wallet(normalisedKey, provider);
  return {
    kind: "rpc",
    address: await wallet.getAddress(),
    chainId: chain.id,
    signer: wallet,
  };
}

export async function switchInjectedChain(chain: Chain): Promise<void> {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("No injected wallet available to switch chain");
  }
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chain.hexId }] });
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    if (code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: chain.hexId,
            chainName: chain.name,
            rpcUrls: [chain.rpc],
            blockExplorerUrls: [chain.explorer],
            nativeCurrency: { name: chain.currency, symbol: chain.currency, decimals: 18 },
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

export function shortAddress(addr: string): string {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function isAddress(addr: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(addr);
}
