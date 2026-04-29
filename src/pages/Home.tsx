import { useState } from "react";
import { Wand2, Terminal } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { Wizard } from "@/components/wizard/Wizard";
import { CliPanel } from "@/components/CliPanel";
import { InteractiveCli } from "@/components/InteractiveCli";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Mode = "wizard" | "cli";

const STORAGE_KEY = "erc20-wizard:mode";

function loadMode(): Mode {
  if (typeof window === "undefined") return "wizard";
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return saved === "cli" ? "cli" : "wizard";
}

export default function Home() {
  const [mode, setMode] = useState<Mode>(() => loadMode());

  function pick(next: Mode) {
    setMode(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore quota errors
      }
    }
  }

  return (
    <div className="relative min-h-screen w-full bg-background text-foreground">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] grid-bg opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[400px] w-[800px] -translate-x-1/2 rounded-full bg-primary/10 blur-[120px]" />

      <AppHeader />

      <main className="mx-auto w-full max-w-7xl px-4 pb-24 pt-10 sm:px-6">
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-primary">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
            Contract Layer · Schema-first · No lock-in
          </div>
          <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            Deploy production ERC-20 + vesting in{" "}
            <span className="bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
              {mode === "wizard" ? "six guided steps" : "a single CLI session"}
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-balance text-base leading-relaxed text-muted-foreground sm:text-lg">
            {mode === "wizard"
              ? "Configure once. Export everywhere — JSON / YAML schema, Foundry script, Hardhat deploy, and an ABI reference. Dry-run on testnets, deploy from a wallet, ship to CI/CD without touching Solidity."
              : "Same precompiled contract, same chain checks, same dry-run. Just a terminal — answer seven prompts and your token is live on-chain."}
          </p>
        </section>

        <section className="mx-auto mt-8 flex max-w-md justify-center">
          <div
            className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-card/80 p-1 shadow-sm backdrop-blur"
            role="tablist"
            aria-label="Choose deployment mode"
          >
            <ModeButton
              active={mode === "wizard"}
              onClick={() => pick("wizard")}
              icon={<Wand2 className="h-4 w-4" />}
              label="Wizard"
              hint="6-step UI"
              testId="mode-wizard"
            />
            <ModeButton
              active={mode === "cli"}
              onClick={() => pick("cli")}
              icon={<Terminal className="h-4 w-4" />}
              label="CLI"
              hint="interactive terminal"
              testId="mode-cli"
            />
          </div>
        </section>

        <section className="mt-10">
          {mode === "wizard" ? <Wizard /> : <InteractiveCli />}
        </section>

        {mode === "cli" ? (
          <section className="mt-10">
            <div className="rounded-xl border border-border/60 bg-card/60 p-5 text-sm text-muted-foreground">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Headless / CI usage
              </p>
              <p className="mt-2">
                The same flow ships as a Node script in{" "}
                <span className="font-mono text-foreground">
                  cli/erc20-wizard.mjs
                </span>{" "}
                — drop it into your CI pipeline with a saved JSON config and an
                env-var private key. Switch back to{" "}
                <button
                  onClick={() => pick("wizard")}
                  className="font-mono text-primary underline-offset-2 hover:underline"
                  data-testid="link-back-to-wizard"
                >
                  Wizard
                </button>{" "}
                any time to export a config file you can replay from the
                terminal.
              </p>
            </div>
          </section>
        ) : (
          <section id="cli" className="mt-16">
            <CliPanel />
          </section>
        )}

        <footer className="mt-16 border-t border-border/60 pt-6 text-center text-xs text-muted-foreground">
          <span className="font-mono">schema v1.0.0</span> · OpenZeppelin
          Contracts v5 · ethers.js v6 · ERC-20 + Vesting Wizard
        </footer>
      </main>
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  icon,
  label,
  hint,
  testId,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  hint: string;
  testId: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      data-testid={testId}
      className={cn(
        "h-9 gap-2 rounded-full px-4 font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {icon}
      <span>{label}</span>
      <span
        className={cn(
          "hidden font-mono text-[10px] uppercase tracking-wider sm:inline",
          active ? "text-primary-foreground/70" : "text-muted-foreground/60",
        )}
      >
        {hint}
      </span>
    </Button>
  );
}
