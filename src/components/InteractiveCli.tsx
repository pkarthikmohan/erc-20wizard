import { useEffect, useMemo, useRef, useState } from "react";
import {
  Terminal,
  Play,
  RefreshCcw,
  Square,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { CHAINS, getChain, type Chain } from "@/lib/chains";
import { connectRpc, isAddress, type WalletConnection } from "@/lib/web3";
import {
  defaultTokenConfig,
  defaultVestingConfig,
  type DeployConfig,
} from "@/lib/types";
import { buildConfig } from "@/lib/exporters";
import { deployTokenFromBrowser, checkBrowserDeployable } from "@/lib/deploy";
import { JsonRpcProvider, ContractFactory, formatEther } from "ethers";
import artifact from "@/lib/wizard-token-artifact.json";

type LineKind = "out" | "prompt" | "input" | "event" | "error" | "info";

type Line = {
  id: number;
  kind: LineKind;
  text: string;
};

type Step =
  | "intro"
  | "name"
  | "symbol"
  | "supply"
  | "owner"
  | "chain"
  | "rpc"
  | "key"
  | "confirmDryRun"
  | "deploying"
  | "afterDryRun"
  | "done";

type Draft = {
  name: string;
  symbol: string;
  supply: string;
  owner: string;
  chainId: number;
  rpcUrl: string;
  privateKey: string;
};

const PROMPT_PREFIX = "erc20-wizard$";

function makeDraft(): Draft {
  return {
    name: "",
    symbol: "",
    supply: "",
    owner: "",
    chainId: CHAINS[0]!.id,
    rpcUrl: CHAINS[0]!.rpc,
    privateKey: "",
  };
}

let LINE_ID = 0;
function newLine(kind: LineKind, text: string): Line {
  LINE_ID += 1;
  return { id: LINE_ID, kind, text };
}

function emitLine(text: string, kind: LineKind = "out"): Line {
  return newLine(kind, text);
}

function eventLine(event: string, payload: Record<string, unknown> = {}): Line {
  return newLine("event", JSON.stringify({ event, ...payload }));
}

function chainList(): string {
  return CHAINS.map(
    (c, i) =>
      `  [${i + 1}] ${c.name.padEnd(22)} chainId=${String(c.id).padEnd(10)} ${c.testnet ? "(testnet)" : "(mainnet)"}`,
  ).join("\n");
}

export function InteractiveCli() {
  const { toast } = useToast();
  const [lines, setLines] = useState<Line[]>(() => welcomeLines());
  const [draft, setDraft] = useState<Draft>(makeDraft());
  const [step, setStep] = useState<Step>("intro");
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll to bottom when new lines come in
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  // Keep focus on input
  useEffect(() => {
    if (!running && inputRef.current) inputRef.current.focus();
  }, [step, running]);

  function append(...newLines: Line[]) {
    setLines((cur) => [...cur, ...newLines]);
  }

  function appendInput(value: string) {
    append(newLine("input", `${PROMPT_PREFIX} ${value}`));
  }

  function reset(silent = false) {
    setDraft(makeDraft());
    setStep("intro");
    setInput("");
    setRunning(false);
    setLines(welcomeLines());
    if (!silent) {
      toast({
        title: "CLI session reset",
        description: "Start a new token generation flow.",
      });
    }
  }

  function startSession() {
    setStep("name");
    append(
      newLine("info", ""),
      newLine("info", "Step 1/7  Token name"),
      newLine(
        "out",
        "  The full human-readable name of your token (e.g. 'MyDAO Token').",
      ),
    );
  }

  async function handleSubmit(rawValue: string) {
    const value = rawValue;
    if (running) return;

    if (step === "intro") {
      const cmd = value.trim();
      appendInput(cmd || "deploy --interactive");
      if (!cmd || cmd === "deploy" || cmd.startsWith("deploy")) {
        startSession();
      } else if (cmd === "help" || cmd === "--help" || cmd === "-h") {
        append(...helpLines());
      } else if (cmd === "clear") {
        reset(true);
      } else {
        append(
          newLine(
            "error",
            `unknown command: ${cmd} — try \`deploy\`, \`help\`, or \`clear\``,
          ),
        );
      }
      setInput("");
      return;
    }

    // Field-collection steps
    if (step === "name") {
      appendInput(value);
      const name = value.trim();
      if (!name) {
        append(newLine("error", "name is required"));
      } else {
        setDraft((d) => ({ ...d, name }));
        append(
          newLine("info", ""),
          newLine("info", "Step 2/7  Token symbol"),
          newLine("out", "  Ticker symbol (1-11 chars, e.g. 'MDAO')."),
        );
        setStep("symbol");
      }
      setInput("");
      return;
    }

    if (step === "symbol") {
      appendInput(value);
      const symbol = value.trim();
      if (!symbol) {
        append(newLine("error", "symbol is required"));
      } else if (symbol.length > 11) {
        append(newLine("error", "symbol must be 11 characters or fewer"));
      } else {
        setDraft((d) => ({ ...d, symbol }));
        append(
          newLine("info", ""),
          newLine("info", "Step 3/7  Initial supply"),
          newLine(
            "out",
            "  Whole-token amount (e.g. 1000000). Decimals are fixed at 18.",
          ),
        );
        setStep("supply");
      }
      setInput("");
      return;
    }

    if (step === "supply") {
      appendInput(value);
      const cleaned = value.trim().replace(/[, _]/g, "");
      if (!/^\d+$/.test(cleaned) || cleaned === "0") {
        append(
          newLine("error", "initial supply must be a positive whole number"),
        );
      } else {
        setDraft((d) => ({ ...d, supply: cleaned }));
        append(
          newLine("info", ""),
          newLine("info", "Step 4/7  Owner address"),
          newLine(
            "out",
            "  0x… address that receives the supply and admin rights.",
          ),
          newLine("out", "  Press Enter to default to the deployer wallet."),
        );
        setStep("owner");
      }
      setInput("");
      return;
    }

    if (step === "owner") {
      appendInput(value || "<deployer>");
      const owner = value.trim();
      if (owner && !isAddress(owner)) {
        append(newLine("error", "owner must be a valid 0x address"));
      } else {
        setDraft((d) => ({ ...d, owner }));
        append(
          newLine("info", ""),
          newLine("info", "Step 5/7  Network"),
          newLine("out", chainList()),
          newLine(
            "out",
            "  Pick a chain by number, name, or chainId (e.g. 1, sepolia, 11155111).",
          ),
        );
        setStep("chain");
      }
      setInput("");
      return;
    }

    if (step === "chain") {
      appendInput(value);
      const picked = pickChain(value.trim());
      if (!picked) {
        append(
          newLine(
            "error",
            "chain not recognised — type a number, short name, or chainId",
          ),
        );
      } else {
        setDraft((d) => ({ ...d, chainId: picked.id, rpcUrl: picked.rpc }));
        append(
          newLine("info", ""),
          newLine("info", "Step 6/7  RPC URL"),
          newLine("out", `  Default: ${picked.rpc}`),
          newLine("out", "  Press Enter to use the default."),
        );
        setStep("rpc");
      }
      setInput("");
      return;
    }

    if (step === "rpc") {
      const url = value.trim() || draft.rpcUrl;
      appendInput(value || draft.rpcUrl);
      if (!/^https?:\/\//i.test(url)) {
        append(newLine("error", "rpc url must start with http:// or https://"));
      } else {
        setDraft((d) => ({ ...d, rpcUrl: url }));
        append(
          newLine("info", ""),
          newLine("info", "Step 7/7  Deployer private key"),
          newLine(
            "out",
            "  0x-prefixed 64-char hex. Stays in your browser — never sent to a server.",
          ),
          newLine(
            "out",
            "  Use a fresh testnet key. Type 'cancel' to abort.",
          ),
        );
        setStep("key");
      }
      setInput("");
      return;
    }

    if (step === "key") {
      const masked = value ? "*".repeat(Math.min(value.length, 12)) + "…" : "";
      appendInput(masked);
      const trimmed = value.trim();
      if (trimmed === "cancel") {
        append(newLine("info", "Cancelled — type `deploy` to start over."));
        setStep("intro");
        setInput("");
        return;
      }
      if (!/^(0x)?[0-9a-fA-F]{64}$/.test(trimmed)) {
        append(
          newLine(
            "error",
            "private key must be 64 hex characters (with or without 0x prefix)",
          ),
        );
      } else {
        setDraft((d) => ({ ...d, privateKey: trimmed }));
        append(
          newLine("info", ""),
          newLine("info", "Configuration assembled. Running dry-run…"),
        );
        setStep("confirmDryRun");
        setInput("");
        // Kick off dry run with the latest values
        await runDryRun({ ...draft, privateKey: trimmed });
      }
      setInput("");
      return;
    }

    if (step === "afterDryRun") {
      appendInput(value);
      const cmd = value.trim().toLowerCase();
      if (cmd === "y" || cmd === "yes" || cmd === "deploy") {
        setInput("");
        await runDeploy(draft);
      } else if (cmd === "n" || cmd === "no" || cmd === "cancel") {
        append(
          newLine("info", "Aborted — no transaction was broadcast."),
          newLine("info", "Type `deploy` to start a new session."),
        );
        setStep("intro");
        setInput("");
      } else {
        append(newLine("error", "answer with `y` to deploy or `n` to abort"));
        setInput("");
      }
      return;
    }

    if (step === "done") {
      appendInput(value);
      const cmd = value.trim().toLowerCase();
      if (cmd === "deploy" || cmd === "new" || cmd === "restart") {
        reset(true);
      } else if (cmd === "clear") {
        reset(true);
      } else {
        append(
          newLine("info", "Session complete. Type `deploy` to start a new one."),
        );
      }
      setInput("");
      return;
    }
  }

  function buildPartialConfig(d: Draft): DeployConfig {
    return buildConfig({
      chainId: d.chainId,
      rpcUrl: d.rpcUrl,
      token: {
        ...defaultTokenConfig,
        name: d.name,
        symbol: d.symbol,
        decimals: 18,
        initialSupply: d.supply,
        owner: d.owner,
        mintable: true,
        burnable: true,
        pausable: false,
        permit: true,
      },
      vesting: defaultVestingConfig,
    });
  }

  async function runDryRun(d: Draft) {
    setRunning(true);
    try {
      const cfg = buildPartialConfig(d);
      const blocker = checkBrowserDeployable(cfg);
      if (!blocker.ok) {
        append(newLine("error", blocker.reason));
        setStep("intro");
        return;
      }

      const provider = new JsonRpcProvider(d.rpcUrl, d.chainId);
      const key = d.privateKey.startsWith("0x")
        ? d.privateKey
        : `0x${d.privateKey}`;
      const { Wallet } = await import("ethers");
      const wallet = new Wallet(key, provider);

      const network = await provider.getNetwork();
      if (Number(network.chainId) !== d.chainId) {
        append(
          newLine(
            "error",
            `RPC reports chainId=${network.chainId} but config expects ${d.chainId}. Refusing to continue.`,
          ),
        );
        setStep("intro");
        return;
      }

      const owner = (d.owner || "").trim() || wallet.address;
      append(
        eventLine("config", {
          chainId: d.chainId,
          name: d.name,
          symbol: d.symbol,
          supply: d.supply,
          owner,
          deployer: wallet.address,
        }),
      );

      const factory = new ContractFactory(
        artifact.abi,
        artifact.bytecode,
        wallet,
      );
      const deployTx = await factory.getDeployTransaction(
        d.name,
        d.symbol,
        BigInt(d.supply),
        owner,
      );
      const gas = await provider.estimateGas({
        ...deployTx,
        from: wallet.address,
      });
      const fee = await provider.getFeeData();
      const gasPrice = fee.maxFeePerGas ?? fee.gasPrice ?? 0n;
      const estFeeWei = gasPrice * gas;
      const balance = await provider.getBalance(wallet.address);

      append(
        eventLine("dryRun", {
          gas: gas.toString(),
          gasPriceGwei: (Number(gasPrice) / 1e9).toFixed(2),
          estFeeEth: formatEther(estFeeWei),
          balanceEth: formatEther(balance),
        }),
      );

      if (balance < estFeeWei) {
        append(
          newLine(
            "error",
            `signer balance ${formatEther(balance)} < estimated fee ${formatEther(estFeeWei)}. Top up the deployer wallet first.`,
          ),
          newLine("info", "Type `deploy` to start over after funding."),
        );
        setStep("intro");
        return;
      }

      append(
        newLine("info", ""),
        newLine(
          "info",
          `Dry-run OK. Broadcast the real transaction now? (y/n)`,
        ),
      );
      setStep("afterDryRun");
    } catch (e: unknown) {
      const msg = (e as Error).message ?? "unknown error";
      append(newLine("error", msg));
      setStep("intro");
    } finally {
      setRunning(false);
    }
  }

  async function runDeploy(d: Draft) {
    setRunning(true);
    setStep("deploying");
    try {
      const chain = getChain(d.chainId);
      if (!chain) throw new Error(`unknown chain ${d.chainId}`);
      const wallet: WalletConnection = await connectRpc(
        d.rpcUrl,
        d.privateKey,
        chain,
      );
      const cfg = buildPartialConfig(d);
      append(eventLine("broadcasting", {}));
      const result = await deployTokenFromBrowser(cfg, wallet);
      append(
        eventLine("deployed", {
          address: result.address,
          txHash: result.txHash,
          blockNumber: result.blockNumber,
        }),
        newLine("info", ""),
        newLine("info", `Token live at ${result.address}`),
        newLine("info", `Explorer: ${result.explorerAddressUrl}`),
        newLine("info", "Type `deploy` to generate another token."),
      );
      toast({
        title: "Token deployed",
        description: `${d.symbol} live at ${result.address.slice(0, 10)}…`,
      });
      setStep("done");
    } catch (e: unknown) {
      const msg = (e as Error).message ?? "deploy failed";
      append(newLine("error", msg));
      setStep("intro");
    } finally {
      setRunning(false);
    }
  }

  const promptLabel = useMemo(() => {
    switch (step) {
      case "intro":
        return PROMPT_PREFIX;
      case "name":
        return "name >";
      case "symbol":
        return "symbol >";
      case "supply":
        return "supply >";
      case "owner":
        return "owner >";
      case "chain":
        return "chain >";
      case "rpc":
        return "rpc-url >";
      case "key":
        return "private-key >";
      case "afterDryRun":
        return "deploy? (y/n) >";
      case "done":
        return PROMPT_PREFIX;
      default:
        return PROMPT_PREFIX;
    }
  }, [step]);

  return (
    <div
      className="overflow-hidden rounded-xl border border-sidebar-border/60 bg-sidebar text-sidebar-foreground shadow-xl"
      data-testid="interactive-cli"
    >
      <div className="flex items-center justify-between gap-3 border-b border-sidebar-border/60 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-sidebar-foreground/70" />
          <span className="font-mono text-xs uppercase tracking-wider text-sidebar-foreground/70">
            erc20-wizard — interactive deploy
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
        </div>
      </div>

      <div
        ref={scrollRef}
        className="h-[460px] overflow-y-auto bg-sidebar/95 px-4 py-4 font-mono text-[13px] leading-relaxed"
      >
        {lines.map((l) => (
          <pre
            key={l.id}
            className={
              "whitespace-pre-wrap break-words " +
              (l.kind === "input"
                ? "text-emerald-300"
                : l.kind === "event"
                  ? "text-cyan-300"
                  : l.kind === "error"
                    ? "text-rose-400"
                    : l.kind === "info"
                      ? "text-amber-200"
                      : l.kind === "prompt"
                        ? "text-emerald-300"
                        : "text-sidebar-foreground/85")
            }
          >
            {l.text}
          </pre>
        ))}
        {running && (
          <div className="mt-2 flex items-center gap-2 text-amber-200">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
            <span className="font-mono text-xs">working…</span>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit(input);
        }}
        className="flex items-center gap-2 border-t border-sidebar-border/60 bg-sidebar/95 px-4 py-3"
      >
        <span className="font-mono text-xs text-emerald-300">
          {promptLabel}
        </span>
        <ChevronRight className="h-3.5 w-3.5 text-sidebar-foreground/50" />
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={running}
          autoComplete="off"
          spellCheck={false}
          type={step === "key" ? "password" : "text"}
          placeholder={running ? "" : promptPlaceholder(step)}
          className="flex-1 bg-transparent font-mono text-sm text-sidebar-foreground placeholder:text-sidebar-foreground/30 focus:outline-none disabled:opacity-40"
          data-testid="cli-input"
        />
        <Button
          type="submit"
          size="sm"
          disabled={running || (!input.trim() && step !== "owner" && step !== "rpc" && step !== "intro")}
          className="h-7 gap-1.5 text-xs"
          data-testid="cli-submit"
        >
          {step === "afterDryRun" ? (
            <>
              <Play className="h-3.5 w-3.5" /> Run
            </>
          ) : (
            <>
              <ChevronRight className="h-3.5 w-3.5" /> Send
            </>
          )}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => reset()}
          className="h-7 gap-1.5 text-xs text-sidebar-foreground/70 hover:text-sidebar-foreground"
          data-testid="cli-reset"
        >
          <RefreshCcw className="h-3.5 w-3.5" /> Reset
        </Button>
      </form>

      <div className="border-t border-sidebar-border/60 bg-sidebar/80 px-4 py-2">
        <p className="font-mono text-[10px] uppercase tracking-wider text-sidebar-foreground/50">
          {step === "intro" || step === "done"
            ? "type `deploy` to start · `help` for commands · `clear` to reset"
            : `step ${stepNumber(step)} of 7 — ${stepLabel(step)} · use ctrl+l in the box to clear`}
        </p>
      </div>
    </div>
  );
}

function welcomeLines(): Line[] {
  LINE_ID = 0;
  return [
    emitLine("erc20-wizard CLI v1.0.0  —  interactive token generator", "info"),
    emitLine("---------------------------------------------------------", "out"),
    emitLine(
      "Generates an OpenZeppelin-based ERC-20 (mintable + burnable + permit, 18 decimals)",
    ),
    emitLine(
      "using the same precompiled bytecode as the in-browser Deploy button.",
    ),
    emitLine(""),
    emitLine("Commands:", "info"),
    emitLine("  deploy        Start an interactive deploy session"),
    emitLine("  help          Show command reference"),
    emitLine("  clear         Reset the terminal"),
    emitLine(""),
    emitLine("Type `deploy` and press Enter to begin.", "info"),
  ];
}

function helpLines(): Line[] {
  return [
    emitLine(""),
    emitLine("Available commands", "info"),
    emitLine("  deploy        Start the 7-step interactive deploy"),
    emitLine("  clear         Reset the terminal session"),
    emitLine("  help, --help  Show this message"),
    emitLine(""),
    emitLine("During a deploy session you'll be prompted for:", "info"),
    emitLine(
      "  name → symbol → supply → owner → chain → rpc → private key",
    ),
    emitLine(""),
    emitLine(
      "The CLI runs a dry-run first (gas estimate + balance check), then asks",
    ),
    emitLine(
      "for confirmation before broadcasting the real deployment transaction.",
    ),
    emitLine(""),
  ];
}

function pickChain(value: string): Chain | undefined {
  if (!value) return undefined;
  const asNum = Number(value);
  if (!Number.isNaN(asNum)) {
    // Try as 1-based index first, then chainId
    if (asNum >= 1 && asNum <= CHAINS.length) return CHAINS[asNum - 1];
    const byId = CHAINS.find((c) => c.id === asNum);
    if (byId) return byId;
  }
  const lower = value.toLowerCase();
  return CHAINS.find(
    (c) =>
      c.shortName.toLowerCase() === lower ||
      c.name.toLowerCase() === lower ||
      c.foundryName.toLowerCase() === lower,
  );
}

function stepNumber(step: Step): number {
  switch (step) {
    case "name":
      return 1;
    case "symbol":
      return 2;
    case "supply":
      return 3;
    case "owner":
      return 4;
    case "chain":
      return 5;
    case "rpc":
      return 6;
    case "key":
      return 7;
    case "confirmDryRun":
    case "afterDryRun":
    case "deploying":
      return 7;
    default:
      return 0;
  }
}

function stepLabel(step: Step): string {
  switch (step) {
    case "name":
      return "token name";
    case "symbol":
      return "token symbol";
    case "supply":
      return "initial supply";
    case "owner":
      return "owner address";
    case "chain":
      return "network";
    case "rpc":
      return "rpc url";
    case "key":
      return "private key";
    case "confirmDryRun":
      return "dry-run";
    case "afterDryRun":
      return "confirm deploy";
    case "deploying":
      return "broadcasting";
    default:
      return "";
  }
}

function promptPlaceholder(step: Step): string {
  switch (step) {
    case "intro":
      return "deploy";
    case "name":
      return "MyDAO Token";
    case "symbol":
      return "MDAO";
    case "supply":
      return "1000000";
    case "owner":
      return "0x… (or leave blank for deployer)";
    case "chain":
      return "1 or sepolia or 11155111";
    case "rpc":
      return "https://… (Enter for default)";
    case "key":
      return "0x… (kept in your browser)";
    case "afterDryRun":
      return "y / n";
    default:
      return "";
  }
}

// suppress unused import warning when Square is unused in current layout
void Square;
