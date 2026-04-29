import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Download, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Stepper, type StepDef } from "@/components/Stepper";
import {
  defaultTokenConfig,
  defaultVestingConfig,
  type DeployConfig,
  type TokenConfig,
  type VestingConfig,
} from "@/lib/types";
import { CHAINS } from "@/lib/chains";
import { isAddress, type WalletConnection } from "@/lib/web3";
import { buildConfig, downloadFile, exportJson } from "@/lib/exporters";

import { Step1Token } from "./Step1Token";
import { Step2Vesting } from "./Step2Vesting";
import { Step3Chain } from "./Step3Chain";
import { Step4Wallet } from "./Step4Wallet";
import { Step5Schema } from "./Step5Schema";
import { Step6Deploy } from "./Step6Deploy";
import { ImportSchemaDialog } from "./ImportSchemaDialog";
import { RpcStatus } from "./RpcStatus";

const STEPS: StepDef[] = [
  { id: "token", title: "Token basics", short: "Token" },
  { id: "vesting", title: "Vesting schedules", short: "Vesting" },
  { id: "chain", title: "Network", short: "Chain" },
  { id: "wallet", title: "Wallet & RPC", short: "Wallet" },
  { id: "schema", title: "Schema preview", short: "Schema" },
  { id: "deploy", title: "Dry-run & deploy", short: "Deploy" },
];

const STORAGE_KEY = "erc20-wizard:state:v1";

type PersistedState = {
  step: number;
  furthest: number;
  token: TokenConfig;
  vesting: VestingConfig;
  chainId: number;
  rpcUrl: string;
};

function loadPersistedState(): PersistedState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.token ||
      !parsed.vesting ||
      typeof parsed.chainId !== "number" ||
      typeof parsed.rpcUrl !== "string"
    ) {
      return null;
    }
    return {
      step: typeof parsed.step === "number" ? parsed.step : 0,
      furthest: typeof parsed.furthest === "number" ? parsed.furthest : 0,
      token: { ...defaultTokenConfig, ...parsed.token },
      vesting: { ...defaultVestingConfig, ...parsed.vesting },
      chainId: parsed.chainId,
      rpcUrl: parsed.rpcUrl,
    };
  } catch {
    return null;
  }
}

export function Wizard() {
  const { toast } = useToast();
  const persisted = useRef<PersistedState | null>(loadPersistedState());
  const restoredRef = useRef(false);

  const [step, setStep] = useState(persisted.current?.step ?? 0);
  const [furthest, setFurthest] = useState(persisted.current?.furthest ?? 0);

  const [token, setToken] = useState<TokenConfig>(
    persisted.current?.token ?? defaultTokenConfig,
  );
  const [vesting, setVesting] = useState<VestingConfig>(
    persisted.current?.vesting ?? defaultVestingConfig,
  );
  const [chainId, setChainId] = useState<number>(
    persisted.current?.chainId ?? CHAINS[0]!.id,
  );
  const [rpcUrl, setRpcUrl] = useState<string>(
    persisted.current?.rpcUrl ?? CHAINS[0]!.rpc,
  );
  const [wallet, setWallet] = useState<WalletConnection | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const payload: PersistedState = {
        step,
        furthest,
        token,
        vesting,
        chainId,
        rpcUrl,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota / serialization errors
    }
  }, [step, furthest, token, vesting, chainId, rpcUrl]);

  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    if (persisted.current) {
      toast({
        title: "Resumed in-progress configuration",
        description: `${persisted.current.token.name} (${persisted.current.token.symbol}) restored from your last session.`,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const config: DeployConfig = useMemo(
    () => buildConfig({ chainId, rpcUrl, token, vesting }),
    [chainId, rpcUrl, token, vesting],
  );

  function go(nextIdx: number) {
    setStep(nextIdx);
    setFurthest((f) => Math.max(f, nextIdx));
  }

  function validateStep(idx: number): string | null {
    if (idx === 0) {
      if (!token.name.trim()) return "Token name is required";
      if (!token.symbol.trim()) return "Token symbol is required";
      if (token.symbol.length > 11) return "Symbol must be 11 characters or fewer";
      if (token.decimals < 0 || token.decimals > 36) return "Decimals must be between 0 and 36";
      if (!/^\d+$/.test(token.initialSupply) || token.initialSupply === "0")
        return "Initial supply must be a positive integer";
      if (token.owner && !isAddress(token.owner)) return "Owner must be a valid 0x address";
    }
    if (idx === 1 && vesting.enabled) {
      if (vesting.schedules.length === 0)
        return "Add at least one vesting schedule, or disable vesting";
      for (const [i, s] of vesting.schedules.entries()) {
        if (!isAddress(s.beneficiary))
          return `Schedule #${i + 1}: beneficiary must be a valid 0x address`;
        if (!/^\d+$/.test(s.amount) || s.amount === "0")
          return `Schedule #${i + 1}: amount must be a positive integer`;
        if (s.durationSeconds <= 0)
          return `Schedule #${i + 1}: duration must be greater than zero`;
        if (s.cliffSeconds < 0) return `Schedule #${i + 1}: cliff cannot be negative`;
      }
    }
    return null;
  }

  function next() {
    const err = validateStep(step);
    if (err) {
      toast({ title: "Fix this first", description: err, variant: "destructive" });
      return;
    }
    go(Math.min(step + 1, STEPS.length - 1));
  }

  function prev() {
    setStep((s) => Math.max(0, s - 1));
  }

  function reset() {
    setStep(0);
    setFurthest(0);
    setToken(defaultTokenConfig);
    setVesting(defaultVestingConfig);
    setChainId(CHAINS[0]!.id);
    setRpcUrl(CHAINS[0]!.rpc);
    setWallet(null);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
    }
    toast({ title: "Wizard reset", description: "Configuration cleared." });
  }

  return (
    <div className="space-y-6">
      <Stepper steps={STEPS} current={step} furthest={furthest} onSelect={go} />

      <div className="rounded-xl border border-border/60 bg-card shadow-sm">
        <div className="border-b border-border/60 px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Step {step + 1} of {STEPS.length}
              </div>
              <h2 className="mt-1 text-xl font-semibold tracking-tight" data-testid="text-step-title">
                {STEPS[step]!.title}
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <ImportSchemaDialog
                onApply={(cfg) => {
                  setToken(cfg.token);
                  setVesting(cfg.vesting);
                  setChainId(cfg.chainId);
                  setRpcUrl(cfg.rpcUrl);
                  setFurthest(STEPS.length - 1);
                  setStep(0);
                  toast({
                    title: "Schema imported",
                    description: `${cfg.token.name} (${cfg.token.symbol}) loaded into all steps.`,
                  });
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const safe =
                    config.token.name.replace(/[^a-zA-Z0-9]/g, "") || "wizard";
                  downloadFile(
                    `${safe}.config.json`,
                    exportJson(config),
                    "application/json",
                  );
                  toast({
                    title: "Config exported",
                    description: `${safe}.config.json saved — re-import any time to resume.`,
                  });
                }}
                className="gap-1.5 text-xs"
                data-testid="button-export-config"
              >
                <Download className="h-3.5 w-3.5" /> Export config
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={reset}
                className="gap-1.5 text-xs text-muted-foreground"
                data-testid="button-reset"
              >
                <RefreshCcw className="h-3.5 w-3.5" /> Reset
              </Button>
            </div>
          </div>
        </div>

        <div className="px-5 py-6">
          {step === 0 && <Step1Token token={token} setToken={setToken} />}
          {step === 1 && <Step2Vesting vesting={vesting} setVesting={setVesting} symbol={token.symbol} />}
          {step === 2 && (
            <Step3Chain
              chainId={chainId}
              setChainId={(id) => {
                setChainId(id);
                const c = CHAINS.find((x) => x.id === id);
                if (c) setRpcUrl(c.rpc);
              }}
              rpcUrl={rpcUrl}
              setRpcUrl={setRpcUrl}
            />
          )}
          {step === 3 && (
            <Step4Wallet
              chainId={chainId}
              rpcUrl={rpcUrl}
              wallet={wallet}
              setWallet={(w) => {
                setWallet(w);
                if (w && !token.owner) setToken({ ...token, owner: w.address });
              }}
            />
          )}
          {step === 4 && <Step5Schema config={config} />}
          {step === 5 && <Step6Deploy config={config} wallet={wallet} onBack={prev} />}
        </div>

        <div className="border-t border-border/60 px-5 pt-4">
          <RpcStatus rpcUrl={rpcUrl} expectedChainId={chainId} />
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={prev}
            disabled={step === 0}
            className="gap-1.5"
            data-testid="button-prev"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {STEPS[step]!.id === "deploy"
              ? "All set — review exports below or deploy from your wallet."
              : "Use Back / Next to navigate. You can revisit completed steps any time."}
          </div>

          {step < STEPS.length - 1 && (
            <Button type="button" onClick={next} className="gap-1.5" data-testid="button-next">
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          )}
          {step === STEPS.length - 1 && (
            <Button
              type="button"
              variant="outline"
              onClick={reset}
              className="gap-1.5"
              data-testid="button-start-over"
            >
              <RefreshCcw className="h-4 w-4" />
              Start over
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
