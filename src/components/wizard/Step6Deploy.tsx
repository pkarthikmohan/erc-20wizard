import { useEffect, useMemo, useState } from "react";
import {
  Rocket,
  ArrowLeft,
  Info,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ExternalLink,
  Copy,
  ChevronDown,
  BadgeCheck,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useToast } from "@/hooks/use-toast";
import type { DeployConfig } from "@/lib/types";
import { getChain } from "@/lib/chains";
import { copyToClipboard } from "@/lib/utils";
import { exportVerifyCommands } from "@/lib/exporters";
import { type WalletConnection } from "@/lib/web3";
import {
  checkBrowserDeployable,
  deployTokenFromBrowser,
  type DeployResult,
  type DeployProgressEvent,
  type VestingDeploymentResult,
} from "@/lib/deploy";

type Props = {
  config: DeployConfig;
  wallet: WalletConnection | null;
  onBack?: () => void;
};

type DeployState =
  | { status: "idle" }
  | { status: "running"; phase: string; events: DeployProgressEvent[] }
  | { status: "ok"; result: DeployResult; events: DeployProgressEvent[] }
  | { status: "error"; message: string; events: DeployProgressEvent[] };

export function Step6Deploy({ config, wallet, onBack }: Props) {
  const { toast } = useToast();
  const chain = getChain(config.chainId);
  const [state, setState] = useState<DeployState>({ status: "idle" });
  const blocker = useMemo(() => checkBrowserDeployable(config), [config]);

  const safe = config.token.name.replace(/[^a-zA-Z0-9]/g, "") || "Token";
  const foundryCmd = `PRIVATE_KEY=$KEY forge script script/Deploy${safe}.s.sol --rpc-url ${config.rpcUrl} --broadcast`;
  const hardhatCmd = `npx hardhat run scripts/deploy.js --network ${chain?.shortName ?? "sepolia"}`;

  async function onDeploy() {
    if (!wallet) {
      toast({
        title: "Connect a wallet on Step 4",
        description: "The Deploy button broadcasts from the connected signer.",
        variant: "destructive",
      });
      return;
    }
    if (!blocker.ok) {
      toast({ title: "Use exported scripts", description: blocker.reason, variant: "destructive" });
      return;
    }
    const events: DeployProgressEvent[] = [];
    setState({
      status: "running",
      phase: "Awaiting wallet signature…",
      events,
    });
    try {
      const result = await deployTokenFromBrowser(config, wallet, (ev) => {
        events.push(ev);
        const phase =
          ev.kind === "phase"
            ? ev.message
            : ev.kind === "tokenDeployed"
              ? "Token deployed — preparing vesting…"
              : ev.kind === "vestingDeployStart"
                ? `Deploying vesting wallet ${ev.index + 1}/${ev.total}…`
                : ev.kind === "vestingDeployed"
                  ? `Vesting wallet ${ev.index + 1}/${ev.total} deployed — funding…`
                  : `Vesting wallet ${ev.index + 1}/${ev.total} funded.`;
        setState({ status: "running", phase, events: [...events] });
      });
      setState({ status: "ok", result, events: [...events] });
      const summary = result.vestingWallets?.length
        ? `${config.token.symbol} live · ${result.vestingWallets.length} vesting wallet${result.vestingWallets.length === 1 ? "" : "s"}`
        : `${config.token.symbol} live at ${result.address.slice(0, 10)}…`;
      toast({ title: "Deploy complete", description: summary });
    } catch (e: unknown) {
      const message = (e as Error).message ?? "Deploy failed";
      setState({ status: "error", message, events: [...events] });
      toast({ title: "Deploy failed", description: message, variant: "destructive" });
    }
  }

  const isTestnet = chain?.testnet ?? false;
  const networkLabel = chain?.name ?? `chain ${config.chainId}`;
  const supplyDisplay = formatSupply(config.token.initialSupply);
  const running = state.status === "running";
  const deployed = state.status === "ok" ? state.result : null;
  const errorMessage = state.status === "error" ? state.message : null;

  return (
    <div className="space-y-6">
      {/* ============== Hero / Ready to deploy ============== */}
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Ready to deploy</h2>
        <p className="mt-1 font-mono text-sm text-muted-foreground" data-testid="text-deploy-summary">
          {config.token.name} · {config.token.symbol} · {networkLabel}
        </p>
      </div>

      {/* Network banner */}
      <div
        className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${
          isTestnet
            ? "border-sky-500/40 bg-sky-500/10 text-sky-500"
            : "border-amber-500/40 bg-amber-500/10 text-amber-500"
        }`}
        data-testid="banner-network"
      >
        {isTestnet ? (
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <span>
          {isTestnet
            ? "Testnet deployment — no real funds required"
            : "Mainnet deployment — real funds will be spent. Confirm contract review and audit before deploying."}
        </span>
      </div>

      {/* Summary card */}
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-xl border border-border/60 bg-secondary/40 p-5 sm:grid-cols-2">
        <SummaryItem
          label="token"
          value={`${config.token.name} (${config.token.symbol})`}
          testId="summary-token"
        />
        <SummaryItem
          label="supply"
          value={supplyDisplay}
          testId="summary-supply"
        />
        <SummaryItem label="network" value={networkLabel} testId="summary-network" />
        <SummaryItem
          label="vesting"
          value={config.vesting.enabled ? `${config.vesting.schedules.length} schedule${config.vesting.schedules.length === 1 ? "" : "s"}` : "disabled"}
          testId="summary-vesting"
        />
      </div>

      {/* Deploy button */}
      {!deployed && (
        <Button
          type="button"
          size="lg"
          onClick={onDeploy}
          disabled={running}
          className="h-12 w-full text-base font-semibold"
          data-testid="button-deploy"
        >
          {running ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" /> {state.phase}
            </>
          ) : (
            <>
              <Rocket className="mr-2 h-5 w-5" /> Deploy to {networkLabel}
            </>
          )}
        </Button>
      )}

      {/* Error state */}
      {errorMessage && (
        <div
          className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          data-testid="text-deploy-error"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Wallet hint */}
      {!wallet && !deployed && (
        <p className="text-xs text-muted-foreground" data-testid="text-no-wallet-hint">
          No signer connected — go back to Step 4 and connect a wallet to broadcast from the
          browser.
        </p>
      )}
      {!blocker.ok && !deployed && (
        <p
          className="text-xs text-amber-500"
          data-testid="text-blocker"
        >
          {blocker.reason}
        </p>
      )}

      {/* Success state */}
      {deployed && (
        <DeployedCard
          result={deployed}
          symbol={config.token.symbol}
          owner={config.token.owner || wallet?.address || ""}
          chainName={networkLabel}
        />
      )}

      {/* Live progress log (running or after completion) */}
      {(state.status === "running" || state.status === "ok" ||
        state.status === "error") &&
        state.events.length > 0 && (
          <ProgressLog events={state.events} />
        )}

      {/* In-step Back button (mirrors mockup; the wizard footer also has Back) */}
      {onBack && !deployed && (
        <div>
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            className="gap-1.5"
            data-testid="button-step-back"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
        </div>
      )}

      {/* ============== Advanced (collapsed) ============== */}
      <CollapsibleSection
        icon={<BadgeCheck className="h-4 w-4 text-primary" />}
        title="Advanced — exported scripts & verification"
        subtitle="Foundry / Hardhat commands, source verification and the post-deploy checklist."
        testId="section-advanced"
      >
        <div className="space-y-4">
          <div>
            <div className="mb-2 text-xs font-medium text-muted-foreground">
              Run from your local toolchain instead
            </div>
            <CommandTabs foundryCmd={foundryCmd} hardhatCmd={hardhatCmd} />
          </div>
          <VerifyPanel config={config} />
          <SecurityPanel config={config} />
        </div>
      </CollapsibleSection>
    </div>
  );
}

// ---------- helpers ----------

function formatSupply(s: string): string {
  if (!s) return "0";
  const cleaned = s.replace(/[, _]/g, "");
  if (!/^\d+$/.test(cleaned)) return s;
  return Number(cleaned).toLocaleString();
}

function SummaryItem({
  label,
  value,
  testId,
}: {
  label: string;
  value: string;
  testId?: string;
}) {
  return (
    <div data-testid={testId}>
      <div className="font-mono text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 break-words text-base font-semibold text-foreground">{value}</div>
    </div>
  );
}

function DeployedCard({
  result,
  symbol,
  owner,
  chainName,
}: {
  result: DeployResult;
  symbol: string;
  owner: string;
  chainName: string;
}) {
  const { toast } = useToast();
  async function copy(value: string, label: string) {
    if (await copyToClipboard(value)) {
      toast({ title: `${label} copied` });
    }
  }
  return (
    <div
      className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-5"
      data-testid="card-deployed"
    >
      <div className="flex items-center gap-2 text-emerald-500">
        <CheckCircle2 className="h-5 w-5" />
        <span className="text-base font-semibold">
          {symbol} deployed to {chainName}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        The full initial supply was minted to{" "}
        <code className="font-mono text-foreground">
          {owner.slice(0, 10)}…{owner.slice(-6)}
        </code>{" "}
        in the constructor.
      </p>
      <div className="space-y-2">
        <DeployedRow
          label="contract"
          value={result.address}
          href={result.explorerAddressUrl}
          onCopy={() => copy(result.address, "Address")}
          testId="row-address"
        />
        <DeployedRow
          label="tx"
          value={result.txHash}
          href={result.explorerTxUrl}
          onCopy={() => copy(result.txHash, "Tx hash")}
          testId="row-tx"
        />
        <DeployedRow
          label="block"
          value={String(result.blockNumber)}
          testId="row-block"
        />
      </div>

      {result.vestingWallets && result.vestingWallets.length > 0 && (
        <div className="mt-3 space-y-2 rounded-lg border border-emerald-500/30 bg-card/60 p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-500">
            Vesting wallets ({result.vestingWallets.length})
          </div>
          <div className="space-y-2">
            {result.vestingWallets.map((vw) => (
              <VestingWalletRow
                key={vw.index}
                vw={vw}
                symbol={symbol}
                onCopyAddress={() =>
                  copy(vw.walletAddress, `Wallet ${vw.index + 1} address`)
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function VestingWalletRow({
  vw,
  symbol,
  onCopyAddress,
}: {
  vw: VestingDeploymentResult;
  symbol: string;
  onCopyAddress: () => void;
}) {
  const cliffLabel = vw.cliffSeconds > 0 ? formatDuration(vw.cliffSeconds) : "no cliff";
  const durationLabel = formatDuration(vw.durationSeconds);
  return (
    <div
      className="rounded-md border border-border/60 bg-card px-3 py-2"
      data-testid={`vesting-wallet-${vw.index}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-mono text-xs text-muted-foreground">
          beneficiary <span className="text-foreground">{vw.beneficiary.slice(0, 10)}…{vw.beneficiary.slice(-6)}</span>
        </div>
        <div className="font-mono text-xs text-foreground">
          {Number(vw.amountWhole).toLocaleString()} {symbol}
        </div>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <code className="flex-1 break-all font-mono text-[11px] text-muted-foreground">
          {vw.walletAddress}
        </code>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onCopyAddress}
          className="h-6 w-6 p-0"
          data-testid={`vesting-wallet-${vw.index}-copy`}
        >
          <Copy className="h-3 w-3" />
        </Button>
        <a
          href={vw.explorerAddressUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md text-primary hover-elevate"
          data-testid={`vesting-wallet-${vw.index}-open`}
        >
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="mt-1 font-mono text-[10px] text-muted-foreground">
        cliff {cliffLabel} · duration {durationLabel}
      </div>
    </div>
  );
}

function formatDuration(seconds: number): string {
  if (!seconds) return "0";
  const days = seconds / 86400;
  if (days >= 30) {
    const months = days / 30;
    return `~${months.toFixed(months >= 10 ? 0 : 1)}mo`;
  }
  if (days >= 1) return `${days.toFixed(days >= 10 ? 0 : 1)}d`;
  const hours = seconds / 3600;
  return `${hours.toFixed(1)}h`;
}

function ProgressLog({ events }: { events: DeployProgressEvent[] }) {
  return (
    <div
      className="rounded-lg border border-border/60 bg-sidebar p-3 font-mono text-[11px] leading-relaxed text-sidebar-foreground/90"
      data-testid="progress-log"
    >
      <div className="mb-1.5 text-[10px] uppercase tracking-wider text-sidebar-foreground/60">
        deploy log
      </div>
      <div className="space-y-0.5">
        {events.map((ev, i) => (
          <div key={i} className="break-all">
            {formatProgressEvent(ev)}
          </div>
        ))}
      </div>
    </div>
  );
}

function formatProgressEvent(ev: DeployProgressEvent): string {
  switch (ev.kind) {
    case "phase":
      return `… ${ev.message}`;
    case "tokenDeployed":
      return `✓ token deployed at ${ev.address.slice(0, 10)}… (block ${ev.blockNumber})`;
    case "vestingDeployStart":
      return `→ vesting ${ev.index + 1}/${ev.total} for ${ev.beneficiary.slice(0, 10)}…`;
    case "vestingDeployed":
      return `✓ vesting ${ev.index + 1}/${ev.total} wallet at ${ev.walletAddress.slice(0, 10)}…`;
    case "vestingFunded":
      return `✓ vesting ${ev.index + 1}/${ev.total} funded with ${Number(ev.amountWhole).toLocaleString()} tokens`;
  }
}

function DeployedRow({
  label,
  value,
  href,
  onCopy,
  testId,
}: {
  label: string;
  value: string;
  href?: string;
  onCopy?: () => void;
  testId?: string;
}) {
  return (
    <div
      className="flex items-center gap-2 rounded-md border border-border/60 bg-card px-3 py-2"
      data-testid={testId}
    >
      <span className="w-16 shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <code className="flex-1 break-all font-mono text-xs">{value}</code>
      {onCopy && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onCopy}
          className="h-7 w-7 p-0"
          data-testid={testId ? `${testId}-copy` : undefined}
        >
          <Copy className="h-3.5 w-3.5" />
        </Button>
      )}
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-primary hover-elevate"
          data-testid={testId ? `${testId}-open` : undefined}
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}
    </div>
  );
}

// ---------- Advanced sub-components (preserved from previous step) ----------

function CommandTabs({
  foundryCmd,
  hardhatCmd,
}: {
  foundryCmd: string;
  hardhatCmd: string;
}) {
  const { toast } = useToast();
  async function copy(cmd: string, label: string) {
    if (await copyToClipboard(cmd)) {
      toast({ title: `${label} command copied` });
    }
  }
  return (
    <Tabs defaultValue="foundry" className="w-full">
      <TabsList className="mb-2">
        <TabsTrigger value="foundry" data-testid="tab-foundry">
          Foundry
        </TabsTrigger>
        <TabsTrigger value="hardhat" data-testid="tab-hardhat">
          Hardhat
        </TabsTrigger>
      </TabsList>
      <TabsContent value="foundry">
        <CommandBlock
          cmd={foundryCmd}
          onCopy={() => copy(foundryCmd, "Foundry")}
          testId="cmd-foundry"
        />
      </TabsContent>
      <TabsContent value="hardhat">
        <CommandBlock
          cmd={hardhatCmd}
          onCopy={() => copy(hardhatCmd, "Hardhat")}
          testId="cmd-hardhat"
        />
      </TabsContent>
    </Tabs>
  );
}

function CommandBlock({
  cmd,
  onCopy,
  testId,
}: {
  cmd: string;
  onCopy: () => void;
  testId?: string;
}) {
  return (
    <div
      className="flex items-start gap-2 rounded-lg border border-border/60 bg-sidebar p-3"
      data-testid={testId}
    >
      <code className="flex-1 break-all font-mono text-xs text-sidebar-foreground">{cmd}</code>
      <Button
        variant="ghost"
        size="sm"
        onClick={onCopy}
        className="h-7 shrink-0 gap-1 text-xs text-sidebar-foreground/80 hover:text-sidebar-foreground"
        data-testid={testId ? `${testId}-copy` : undefined}
      >
        <Copy className="h-3.5 w-3.5" /> Copy
      </Button>
    </div>
  );
}

function CollapsibleSection({
  icon,
  title,
  subtitle,
  children,
  testId,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-xl border border-border/60 bg-card shadow-sm"
      data-testid={testId}
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover-elevate"
          data-testid={testId ? `${testId}-trigger` : undefined}
        >
          <div className="flex items-center gap-2">
            {icon}
            <div>
              <div className="text-sm font-semibold">{title}</div>
              {subtitle && <div className="text-xs text-muted-foreground">{subtitle}</div>}
            </div>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border-t border-border/60 px-5 py-4">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function VerifyPanel({ config }: { config: DeployConfig }) {
  const { toast } = useToast();
  const chain = getChain(config.chainId);
  const entries = useMemo(() => exportVerifyCommands(config), [config]);
  const apiEnv = chain?.verifyApiEnv ?? "ETHERSCAN_API_KEY";

  async function copy(cmd: string, label: string) {
    if (await copyToClipboard(cmd)) {
      toast({ title: `${label} copied` });
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        After broadcast, paste the deployed addresses into these commands to verify the source on{" "}
        <a
          href={chain?.explorer ?? "#"}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
        >
          {chain?.explorer.replace("https://", "") ?? "the explorer"}
        </a>
        . Constructor args are already ABI-encoded.
      </p>

      <VerifyReadiness apiEnv={apiEnv} />

      {entries.map((v, i) => (
        <div
          key={i}
          className="space-y-2 rounded-lg border border-border/60 bg-secondary/30 p-3"
          data-testid={`verify-entry-${i}`}
        >
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <span>{v.label}</span>
            <code className="rounded bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              {v.signature}
            </code>
          </div>
          <code className="block break-all font-mono text-[11px] text-muted-foreground">
            args: ({v.args.join(", ")})
          </code>
          <Tabs defaultValue="foundry" className="w-full">
            <TabsList className="h-8">
              <TabsTrigger value="foundry" className="h-6 px-2 text-xs">
                Foundry
              </TabsTrigger>
              <TabsTrigger value="hardhat" className="h-6 px-2 text-xs">
                Hardhat
              </TabsTrigger>
            </TabsList>
            <TabsContent value="foundry">
              <CommandBlock
                cmd={v.foundryCmd}
                onCopy={() => copy(v.foundryCmd, `Foundry ${v.label}`)}
              />
            </TabsContent>
            <TabsContent value="hardhat">
              <CommandBlock
                cmd={v.hardhatCmd}
                onCopy={() => copy(v.hardhatCmd, `Hardhat ${v.label}`)}
              />
            </TabsContent>
          </Tabs>
        </div>
      ))}
    </div>
  );
}

function SecurityPanel({ config }: { config: DeployConfig }) {
  const items = [
    { label: "Run Slither static analysis", cmd: "slither .", href: "https://github.com/crytic/slither" },
    {
      label: "Set up monitoring on OpenZeppelin Defender",
      cmd: "Add Sentinels for Transfer + ownership events",
      href: "https://defender.openzeppelin.com",
    },
    {
      label: "Index events with The Graph",
      cmd: `subgraph entities: Transfer, ${config.vesting.enabled ? "ERC20Released, " : ""}OwnershipTransferred`,
      href: "https://thegraph.com",
    },
    {
      label: "Transfer ownership to a multisig (Safe)",
      cmd: "token.transferOwnership(<safe-address>)",
      href: "https://safe.global",
    },
  ];
  return (
    <div className="rounded-lg border border-border/60 bg-card p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <ShieldCheck className="h-4 w-4 text-primary" /> Post-deploy checklist
      </div>
      <ul className="space-y-2">
        {items.map((it, i) => (
          <li
            key={i}
            className="flex items-start justify-between gap-3 rounded-md border border-border/60 bg-secondary/30 p-3"
            data-testid={`security-item-${i}`}
          >
            <div className="min-w-0">
              <div className="text-sm font-medium">{it.label}</div>
              <code className="mt-0.5 block break-all font-mono text-xs text-muted-foreground">
                {it.cmd}
              </code>
            </div>
            <a
              href={it.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border/60 bg-card px-2 py-1 text-xs text-primary hover-elevate"
            >
              Open <ExternalLink className="h-3 w-3" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function VerifyReadiness({ apiEnv }: { apiEnv: string }) {
  const { toast } = useToast();
  const storageKey = `erc20-wizard:verify-ready:${apiEnv}`;
  const [confirmed, setConfirmed] = useState(false);
  const [keyValue, setKeyValue] = useState("");
  const exportCmd = `export ${apiEnv}=<your-key>`;

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      setConfirmed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      // ignore
    }
  }, [storageKey]);

  function persist(next: boolean) {
    setConfirmed(next);
    if (typeof window === "undefined") return;
    try {
      if (next) window.localStorage.setItem(storageKey, "1");
      else window.localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  }

  const trimmedKey = keyValue.trim();
  const keyLooksValid = trimmedKey.length >= 16 && /^[A-Za-z0-9_-]+$/.test(trimmedKey);
  const ready = confirmed || keyLooksValid;

  async function copyExport() {
    if (await copyToClipboard(exportCmd)) {
      toast({ title: "Export command copied" });
    }
  }

  return (
    <div
      className={`rounded-lg border p-3 text-xs ${
        ready ? "border-emerald-500/40 bg-emerald-500/10" : "border-amber-500/40 bg-amber-500/10"
      }`}
      data-testid="verify-readiness"
    >
      <div className="flex items-center gap-2">
        {ready ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" data-testid="icon-ready" />
        ) : (
          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" data-testid="icon-not-ready" />
        )}
        <span
          className={
            ready
              ? "text-sm font-semibold text-emerald-500"
              : "text-sm font-semibold text-amber-500"
          }
          data-testid="text-readiness-label"
        >
          {ready
            ? `Verification ready — ${apiEnv} acknowledged`
            : `Verification not ready — ${apiEnv} not detected`}
        </span>
      </div>

      {!ready && (
        <p className="mt-1 text-muted-foreground">
          The wizard runs in your browser and can&apos;t read your shell environment. Set the key
          locally before running the verify commands below, then confirm here.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <code className="flex-1 break-all rounded-md border border-border/60 bg-sidebar px-2 py-1 font-mono text-[11px] text-sidebar-foreground">
          {exportCmd}
        </code>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={copyExport}
          className="h-7 gap-1 text-xs"
          data-testid="button-copy-export"
        >
          <Copy className="h-3 w-3" /> Copy
        </Button>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <Label htmlFor="verify-api-key" className="text-[11px] text-muted-foreground">
            Or paste your key here to validate format (not stored)
          </Label>
          <div className="mt-1 flex items-center gap-2">
            <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
            <Input
              id="verify-api-key"
              type="password"
              value={keyValue}
              placeholder="e.g. AB12CD34…"
              onChange={(e) => setKeyValue(e.target.value)}
              className="h-8 font-mono text-xs"
              data-testid="input-verify-key"
            />
          </div>
          {trimmedKey && !keyLooksValid && (
            <p className="mt-1 font-mono text-[11px] text-destructive" data-testid="text-key-invalid">
              Key looks malformed (expect 16+ alphanumeric / dash / underscore chars).
            </p>
          )}
        </div>
        <Button
          type="button"
          variant={confirmed ? "outline" : "default"}
          size="sm"
          onClick={() => persist(!confirmed)}
          className="h-8 gap-1.5"
          data-testid="button-confirm-key"
        >
          {confirmed ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" /> Marked as set
            </>
          ) : (
            <>I&apos;ve set this</>
          )}
        </Button>
      </div>
    </div>
  );
}
