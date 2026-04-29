import { useCallback, useEffect, useRef, useState } from "react";
import { JsonRpcProvider } from "ethers";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | {
      kind: "ok";
      chainId: number;
      blockNumber: number;
      latencyMs: number;
      mismatch: boolean;
    }
  | { kind: "error"; message: string };

type Props = {
  rpcUrl: string;
  expectedChainId: number;
};

export function RpcStatus({ rpcUrl, expectedChainId }: Props) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const requestIdRef = useRef(0);

  const probe = useCallback(async () => {
    const myRequestId = ++requestIdRef.current;
    setStatus({ kind: "loading" });

    if (!rpcUrl || !/^https?:\/\//i.test(rpcUrl)) {
      if (requestIdRef.current === myRequestId) {
        setStatus({ kind: "error", message: "RPC URL must start with http(s)://" });
      }
      return;
    }

    const started = performance.now();
    try {
      const provider = new JsonRpcProvider(rpcUrl);
      const [network, blockNumber] = await Promise.all([
        provider.getNetwork(),
        provider.getBlockNumber(),
      ]);
      const chainId = Number(network.chainId);
      const latencyMs = Math.round(performance.now() - started);
      provider.destroy();
      if (requestIdRef.current !== myRequestId) return;
      setStatus({
        kind: "ok",
        chainId,
        blockNumber,
        latencyMs,
        mismatch: chainId !== expectedChainId,
      });
    } catch (err) {
      if (requestIdRef.current !== myRequestId) return;
      const message =
        err instanceof Error ? err.message : "Unable to reach RPC endpoint";
      setStatus({ kind: "error", message });
    }
  }, [rpcUrl, expectedChainId]);

  useEffect(() => {
    const t = window.setTimeout(probe, 400);
    return () => window.clearTimeout(t);
  }, [probe]);

  return (
    <div
      className="rounded-lg border border-border/60 bg-muted/20 px-4 py-3 text-xs"
      data-testid="rpc-status-panel"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Radio className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="font-mono uppercase tracking-wider text-muted-foreground">
            RPC status
          </span>
          <span
            className="truncate font-mono text-[11px] text-muted-foreground/80"
            title={rpcUrl}
          >
            · {rpcUrl || "(no URL)"}
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={probe}
          disabled={status.kind === "loading"}
          className="h-7 gap-1.5 px-2 text-[11px] text-muted-foreground"
          data-testid="button-rpc-refresh"
        >
          <RefreshCw
            className={`h-3 w-3 ${status.kind === "loading" ? "animate-spin" : ""}`}
          />
          Re-check
        </Button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px]">
        {status.kind === "idle" && (
          <span className="text-muted-foreground">Waiting…</span>
        )}

        {status.kind === "loading" && (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" /> Pinging endpoint…
          </span>
        )}

        {status.kind === "ok" && (
          <>
            <span
              className={
                status.mismatch
                  ? "flex items-center gap-1.5 text-amber-500"
                  : "flex items-center gap-1.5 text-emerald-500"
              }
              data-testid="text-rpc-state"
            >
              {status.mismatch ? (
                <AlertTriangle className="h-3 w-3" />
              ) : (
                <CheckCircle2 className="h-3 w-3" />
              )}
              {status.mismatch ? "Chain ID mismatch" : "Connected"}
            </span>
            <span className="text-muted-foreground">
              chainId:{" "}
              <span
                className={status.mismatch ? "text-amber-500" : "text-foreground"}
                data-testid="text-rpc-chainid"
              >
                {status.chainId}
              </span>
              {status.mismatch && (
                <span className="ml-1 text-muted-foreground">
                  (expected {expectedChainId})
                </span>
              )}
            </span>
            <span className="text-muted-foreground">
              block:{" "}
              <span className="text-foreground" data-testid="text-rpc-block">
                {status.blockNumber.toLocaleString()}
              </span>
            </span>
            <span className="text-muted-foreground">
              latency:{" "}
              <span className="text-foreground" data-testid="text-rpc-latency">
                {status.latencyMs}ms
              </span>
            </span>
          </>
        )}

        {status.kind === "error" && (
          <span
            className="flex items-center gap-1.5 text-destructive"
            data-testid="text-rpc-error"
          >
            <AlertTriangle className="h-3 w-3" />
            {status.message}
          </span>
        )}
      </div>
    </div>
  );
}
