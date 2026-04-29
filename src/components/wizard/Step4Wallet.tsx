import { useState } from "react";
import { Wallet, KeyRound, Plug, CheckCircle2, EyeOff, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  connectInjected,
  connectRpc,
  shortAddress,
  switchInjectedChain,
  type WalletConnection,
} from "@/lib/web3";
import { getChain } from "@/lib/chains";
import { cn } from "@/lib/utils";

type Props = {
  chainId: number;
  rpcUrl: string;
  wallet: WalletConnection | null;
  setWallet: (w: WalletConnection | null) => void;
};

export function Step4Wallet({ chainId, rpcUrl, wallet, setWallet }: Props) {
  const { toast } = useToast();
  const [loading, setLoading] = useState<"injected" | "rpc" | null>(null);
  const [pk, setPk] = useState("");
  const [showPk, setShowPk] = useState(false);
  const chain = getChain(chainId);

  async function onInjected() {
    setLoading("injected");
    try {
      const w = await connectInjected();
      setWallet(w);
      toast({ title: "Wallet connected", description: shortAddress(w.address) });
      if (chain && w.chainId !== chain.id) {
        toast({
          title: "Chain mismatch",
          description: `Switching to ${chain.name}`,
        });
        try {
          await switchInjectedChain(chain);
          const re = await connectInjected();
          setWallet(re);
        } catch (e: unknown) {
          toast({
            title: "Could not switch chain",
            description: (e as Error).message,
            variant: "destructive",
          });
        }
      }
    } catch (e: unknown) {
      toast({
        title: "Connection failed",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setLoading(null);
    }
  }

  async function onRpc() {
    if (!chain) return;
    setLoading("rpc");
    try {
      const w = await connectRpc(rpcUrl, pk, chain);
      setWallet(w);
      toast({ title: "Signer ready", description: shortAddress(w.address) });
    } catch (e: unknown) {
      toast({
        title: "RPC connection failed",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setLoading(null);
    }
  }

  function disconnect() {
    setWallet(null);
    setPk("");
  }

  return (
    <div className="space-y-6">
      {wallet ? (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-primary/40 bg-primary/10 p-4"
          data-testid="card-wallet-connected"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-medium">Connected via {wallet.kind === "injected" ? "browser wallet" : "RPC + key"}</div>
              <div className="font-mono text-xs text-muted-foreground" data-testid="text-wallet-address">
                {wallet.address}
              </div>
              <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                chainId: {wallet.chainId} {chain && wallet.chainId !== chain.id && (
                  <span className="ml-2 text-amber-500">⚠ does not match selected ({chain.id})</span>
                )}
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={disconnect}
            data-testid="button-disconnect-wallet"
          >
            Disconnect
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-lg border border-border/60 bg-card p-5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent/15 text-accent">
                <Wallet className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">Browser wallet</h3>
                <p className="text-xs text-muted-foreground">
                  MetaMask, Rabby, or any EIP-1193 provider.
                </p>
              </div>
            </div>
            <Button
              type="button"
              onClick={onInjected}
              disabled={loading !== null}
              className="w-full gap-1.5"
              data-testid="button-connect-injected"
            >
              <Plug className="h-4 w-4" />
              {loading === "injected" ? "Requesting..." : "Connect wallet"}
            </Button>
            <p className="text-[11px] text-muted-foreground">
              Recommended for interactive deploys. Your private key never leaves the wallet.
            </p>
          </div>

          <div className="space-y-3 rounded-lg border border-border/60 bg-card p-5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/15 text-primary">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">RPC + private key</h3>
                <p className="text-xs text-muted-foreground">
                  Headless mode for CI/CD. Key is held in-memory only.
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Private key</Label>
              <div className="relative">
                <Input
                  type={showPk ? "text" : "password"}
                  value={pk}
                  onChange={(e) => setPk(e.target.value.trim())}
                  placeholder="0x... (64 hex chars)"
                  className="pr-10 font-mono text-xs"
                  data-testid="input-private-key"
                />
                <button
                  type="button"
                  onClick={() => setShowPk(!showPk)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover-elevate"
                  data-testid="button-toggle-pk-visibility"
                >
                  {showPk ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <Badge variant="outline" className="border-amber-500/40 text-[10px] text-amber-500">
                Use a fresh testnet key. Never paste a mainnet key into a browser.
              </Badge>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={onRpc}
              disabled={loading !== null || !pk}
              className="w-full gap-1.5"
              data-testid="button-connect-rpc"
            >
              <KeyRound className="h-4 w-4" />
              {loading === "rpc" ? "Connecting..." : "Use RPC + key"}
            </Button>
          </div>
        </div>
      )}

      {chain && (
        <div className={cn("rounded-lg border p-3 text-xs", "border-border/60 bg-secondary/40")}>
          Target network: <span className="font-mono">{chain.name}</span> · chainId{" "}
          <span className="font-mono">{chain.id}</span> · RPC{" "}
          <span className="font-mono break-all">{rpcUrl}</span>
        </div>
      )}
    </div>
  );
}
