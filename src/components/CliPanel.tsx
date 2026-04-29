import { Terminal, Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { copyToClipboard } from "@/lib/utils";
import cliScript from "../../cli/erc20-wizard.mjs?raw";

const STEP_INSTALL = `# 1. Install Node 18+ and the two dependencies the script needs
npm install ethers@^6 js-yaml@^4`;

const STEP_CONFIG = `# 2. Save your token config (export it from Step 5 of the wizard)
cat > token.config.json <<'EOF'
{
  "schemaVersion": "1.0.0",
  "chainId": 11155111,
  "rpcUrl": "https://ethereum-sepolia-rpc.publicnode.com",
  "token": {
    "name": "MyDAO Token",
    "symbol": "MDAO",
    "decimals": 18,
    "initialSupply": "1000000",
    "owner": "",
    "mintable": true,
    "burnable": true,
    "pausable": false,
    "permit": true
  },
  "vesting": { "enabled": false, "startTimestamp": 0, "schedules": [] }
}
EOF`;

const STEP_DRYRUN = `# 3. Dry-run first — estimates gas, validates chain, never sends a tx
export ERC20_WIZARD_KEY=0xYOUR_DEPLOYER_PRIVATE_KEY
node cli/erc20-wizard.mjs deploy \\
  --config ./token.config.json \\
  --rpc    https://ethereum-sepolia-rpc.publicnode.com \\
  --dry-run`;

const STEP_DEPLOY = `# 4. Real deploy — broadcasts the transaction and prints the address
node cli/erc20-wizard.mjs deploy \\
  --config ./token.config.json \\
  --rpc    https://ethereum-sepolia-rpc.publicnode.com`;

function CodeBlock({
  label,
  code,
  testId,
}: {
  label: string;
  code: string;
  testId: string;
}) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (await copyToClipboard(code)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }
  return (
    <div className="overflow-hidden rounded-lg border border-sidebar-border/60 bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between border-b border-sidebar-border/60 px-3 py-2">
        <div className="font-mono text-[11px] uppercase tracking-wider text-sidebar-foreground/70">
          {label}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={copy}
          className="h-7 gap-1.5 text-sidebar-foreground/80 hover:text-sidebar-foreground"
          data-testid={testId}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre className="overflow-auto p-4 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function CliPanel() {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/15 text-primary">
          <Terminal className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-sm font-semibold">CLI parity (headless mode)</h3>
          <p className="text-xs text-muted-foreground">
            Same schema, same bytecode as the in-browser Deploy. Run from a server, CI, or your
            terminal — no UI required.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3">
        <CodeBlock label="step 1 — install" code={STEP_INSTALL} testId="copy-cli-install" />
        <CodeBlock label="step 2 — config file" code={STEP_CONFIG} testId="copy-cli-config" />
        <CodeBlock label="step 3 — dry run" code={STEP_DRYRUN} testId="copy-cli-dryrun" />
        <CodeBlock label="step 4 — deploy" code={STEP_DEPLOY} testId="copy-cli-deploy" />
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            cli/erc20-wizard.mjs (the real script that ships with this project)
          </h4>
        </div>
        <CodeBlock
          label="cli/erc20-wizard.mjs"
          code={cliScript}
          testId="copy-cli-script"
        />
      </div>

      <div className="mt-4 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
        <div className="rounded-md border border-border/60 bg-secondary/40 p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            JSON output
          </div>
          <div className="mt-1 font-mono text-foreground">
            line-delimited {"{ event, ... }"}
          </div>
        </div>
        <div className="rounded-md border border-border/60 bg-secondary/40 p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Safety
          </div>
          <div className="mt-1 font-mono text-foreground">
            chain-id check + dry-run + balance check
          </div>
        </div>
        <div className="rounded-md border border-border/60 bg-secondary/40 p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Limitations
          </div>
          <div className="mt-1 font-mono text-foreground">
            no pausable / non-18 decimals / vesting (use Foundry export)
          </div>
        </div>
      </div>
    </div>
  );
}
