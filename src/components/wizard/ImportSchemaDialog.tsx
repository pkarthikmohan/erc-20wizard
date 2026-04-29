import { useRef, useState } from "react";
import yaml from "js-yaml";
import { Upload, FileUp, FileJson2, FileText, AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  defaultTokenConfig,
  defaultVestingConfig,
  type DeployConfig,
  type TokenConfig,
  type VestingConfig,
} from "@/lib/types";
import { CHAINS } from "@/lib/chains";
import { isAddress } from "@/lib/web3";

type ParsedConfig = Pick<DeployConfig, "chainId" | "rpcUrl" | "token" | "vesting">;

type Props = {
  onApply: (cfg: ParsedConfig) => void;
};

const SAMPLE = `{
  "schemaVersion": "1.0.0",
  "chainId": 11155111,
  "rpcUrl": "https://ethereum-sepolia-rpc.publicnode.com",
  "token": {
    "name": "Acme Token",
    "symbol": "ACME",
    "decimals": 18,
    "initialSupply": "1000000",
    "owner": "",
    "mintable": true,
    "burnable": false,
    "pausable": false,
    "permit": true
  },
  "vesting": {
    "enabled": false,
    "startTimestamp": 1735689600,
    "schedules": []
  }
}`;

export function ImportSchemaDialog({ onApply }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [parsed, setParsed] = useState<ParsedConfig | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function reset() {
    setText("");
    setError(null);
    setWarnings([]);
    setParsed(null);
  }

  function handleFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? "");
      setText(content);
      validate(content);
    };
    reader.readAsText(file);
  }

  function tryParse(raw: string): unknown {
    const trimmed = raw.trim();
    if (!trimmed) throw new Error("Paste or upload a JSON / YAML schema first.");
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      return JSON.parse(trimmed);
    }
    return yaml.load(trimmed);
  }

  function validate(raw: string) {
    setError(null);
    setWarnings([]);
    setParsed(null);
    try {
      const obj = tryParse(raw) as Partial<DeployConfig>;
      if (!obj || typeof obj !== "object") throw new Error("Schema must be an object");

      const warn: string[] = [];

      const chainIdNum = Number(obj.chainId ?? 0);
      if (!Number.isFinite(chainIdNum) || chainIdNum <= 0)
        throw new Error("`chainId` is required and must be a positive number");
      if (!CHAINS.find((c) => c.id === chainIdNum))
        warn.push(`Chain ${chainIdNum} is not in the built-in registry — RPC will still be used.`);

      const rpcUrl = String(obj.rpcUrl ?? "").trim();
      if (!rpcUrl) throw new Error("`rpcUrl` is required");
      if (!/^https?:\/\//i.test(rpcUrl)) warn.push("rpcUrl should start with http(s)://");

      const tokenIn = (obj.token ?? {}) as Partial<TokenConfig>;
      const token: TokenConfig = {
        ...defaultTokenConfig,
        ...tokenIn,
        name: String(tokenIn.name ?? "").trim() || defaultTokenConfig.name,
        symbol: String(tokenIn.symbol ?? "").trim().toUpperCase() || defaultTokenConfig.symbol,
        decimals: clampInt(tokenIn.decimals, 0, 36, defaultTokenConfig.decimals),
        initialSupply: String(tokenIn.initialSupply ?? defaultTokenConfig.initialSupply).replace(/[^\d]/g, "") || "0",
        owner: String(tokenIn.owner ?? "").trim(),
        mintable: !!tokenIn.mintable,
        burnable: !!tokenIn.burnable,
        pausable: !!tokenIn.pausable,
        permit: !!tokenIn.permit,
      };
      if (!token.name) throw new Error("`token.name` is required");
      if (!token.symbol) throw new Error("`token.symbol` is required");
      if (token.symbol.length > 11) warn.push("Symbol is longer than 11 chars — wallets may truncate it.");
      if (!/^\d+$/.test(token.initialSupply) || token.initialSupply === "0")
        throw new Error("`token.initialSupply` must be a positive integer string");
      if (token.owner && !isAddress(token.owner))
        warn.push("token.owner is not a valid 0x address — will be cleared.");
      if (token.owner && !isAddress(token.owner)) token.owner = "";

      const vestingIn = (obj.vesting ?? {}) as Partial<VestingConfig>;
      const vesting: VestingConfig = {
        enabled: !!vestingIn.enabled,
        startTimestamp:
          Number.isFinite(Number(vestingIn.startTimestamp)) && Number(vestingIn.startTimestamp) > 0
            ? Number(vestingIn.startTimestamp)
            : defaultVestingConfig.startTimestamp,
        schedules: Array.isArray(vestingIn.schedules)
          ? vestingIn.schedules.map((s, i) => {
              const beneficiary = String((s as { beneficiary?: string }).beneficiary ?? "").trim();
              const amount = String((s as { amount?: string }).amount ?? "0").replace(/[^\d]/g, "");
              const cliffSeconds = Math.max(0, Number((s as { cliffSeconds?: number }).cliffSeconds ?? 0));
              const durationSeconds = Math.max(
                1,
                Number((s as { durationSeconds?: number }).durationSeconds ?? 86400),
              );
              if (beneficiary && !isAddress(beneficiary))
                warn.push(`schedule[${i}].beneficiary is not a valid 0x address.`);
              return { beneficiary, amount: amount || "0", cliffSeconds, durationSeconds };
            })
          : [],
      };
      if (vesting.enabled && vesting.schedules.length === 0)
        warn.push("vesting.enabled is true but no schedules provided.");

      setParsed({ chainId: chainIdNum, rpcUrl, token, vesting });
      setWarnings(warn);
    } catch (e: unknown) {
      setError((e as Error).message);
    }
  }

  function apply() {
    if (!parsed) return;
    onApply(parsed);
    setOpen(false);
    reset();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          data-testid="button-open-import"
        >
          <Upload className="h-3.5 w-3.5" /> Import schema
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileUp className="h-4 w-4 text-primary" />
            Import existing schema
          </DialogTitle>
          <DialogDescription>
            Paste a <span className="font-mono text-xs">.json</span> or{" "}
            <span className="font-mono text-xs">.yaml</span> file generated by the wizard or
            CLI. All six steps will be pre-populated for editing.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.yaml,.yml,application/json,text/yaml"
              className="hidden"
              data-testid="input-file-upload"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="gap-1.5"
              onClick={() => fileInputRef.current?.click()}
              data-testid="button-pick-file"
            >
              <FileJson2 className="h-3.5 w-3.5" /> Choose file
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs text-muted-foreground"
              onClick={() => {
                setText(SAMPLE);
                validate(SAMPLE);
              }}
              data-testid="button-load-sample"
            >
              <FileText className="h-3.5 w-3.5" /> Load sample
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="schema-text" className="text-xs text-muted-foreground">
              Or paste below (auto-detects JSON / YAML)
            </Label>
            <Textarea
              id="schema-text"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (e.target.value.trim()) validate(e.target.value);
                else {
                  setError(null);
                  setParsed(null);
                  setWarnings([]);
                }
              }}
              placeholder={SAMPLE}
              rows={12}
              className="font-mono text-xs"
              data-testid="textarea-schema"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="font-mono break-all">{error}</span>
            </div>
          )}

          {parsed && !error && (
            <div className="rounded-md border border-primary/40 bg-primary/10 p-3 text-xs">
              <div className="flex items-center gap-2 font-medium text-primary">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Schema parsed — {parsed.token.name} ({parsed.token.symbol}) on chain{" "}
                {parsed.chainId}
                {parsed.vesting.enabled
                  ? `, ${parsed.vesting.schedules.length} vesting schedule${parsed.vesting.schedules.length === 1 ? "" : "s"}`
                  : ", no vesting"}
              </div>
              {warnings.length > 0 && (
                <ul className="mt-2 space-y-1 text-amber-500">
                  {warnings.map((w, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {w}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={apply}
            disabled={!parsed || !!error}
            className="gap-1.5"
            data-testid="button-apply-import"
          >
            <Upload className="h-4 w-4" /> Apply to wizard
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(n)));
}
