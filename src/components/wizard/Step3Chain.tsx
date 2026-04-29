import { Globe, Server, AlertTriangle } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CHAINS, getChain } from "@/lib/chains";
import { cn } from "@/lib/utils";

type Props = {
  chainId: number;
  setChainId: (id: number) => void;
  rpcUrl: string;
  setRpcUrl: (url: string) => void;
};

export function Step3Chain({ chainId, setChainId, rpcUrl, setRpcUrl }: Props) {
  const selected = getChain(chainId);
  return (
    <div className="space-y-6">
      <div>
        <Label className="text-sm font-medium">Target network</Label>
        <p className="mb-3 text-xs text-muted-foreground">
          Pick a testnet first. Mainnet deploys are warned at the deploy step.
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {CHAINS.map((c) => {
            const active = c.id === chainId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setChainId(c.id)}
                data-testid={`button-chain-${c.shortName}`}
                className={cn(
                  "rounded-lg border p-3 text-left transition-colors hover-elevate",
                  active
                    ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                    : "border-border bg-card",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{c.name}</span>
                  {c.testnet ? (
                    <Badge variant="outline" className="border-primary/40 text-[10px] text-primary">
                      testnet
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="border-amber-500/40 text-[10px] text-amber-500">
                      mainnet
                    </Badge>
                  )}
                </div>
                <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                  chainId: {c.id} · {c.currency}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="rpc-url" className="flex items-center gap-2 text-sm">
          <Server className="h-3.5 w-3.5 text-primary" /> RPC URL
        </Label>
        <Input
          id="rpc-url"
          value={rpcUrl}
          onChange={(e) => setRpcUrl(e.target.value)}
          className="font-mono text-xs"
          data-testid="input-rpc-url"
        />
        <p className="text-xs text-muted-foreground">
          Defaults to a public node. Override with Alchemy / QuickNode / Infura for production.
        </p>
      </div>

      {selected && (
        <div className="rounded-lg border border-border/60 bg-secondary/40 p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Globe className="h-4 w-4 text-primary" /> {selected.name}
          </div>
          <div className="mt-2 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
            <span>
              chainId: <span className="font-mono text-foreground">{selected.id}</span>
            </span>
            <span>
              hex: <span className="font-mono text-foreground">{selected.hexId}</span>
            </span>
            <span>
              currency: <span className="font-mono text-foreground">{selected.currency}</span>
            </span>
            <span>
              explorer:{" "}
              <a
                href={selected.explorer}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-primary hover:underline"
              >
                {selected.explorer.replace("https://", "")}
              </a>
            </span>
          </div>
          {!selected.testnet && (
            <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Mainnet selected. Run a full dry-run and review exports before signing any
                deployment transaction.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
