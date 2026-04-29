import { FileJson, FileCode, FileText, Download, Hammer, Wrench, ShieldCheck } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/CodeBlock";
import {
  exportAbiDoc,
  exportFoundryScript,
  exportHardhatScript,
  exportJson,
  exportSolidity,
  exportYaml,
  exportVerifyCommands,
  downloadZip,
} from "@/lib/exporters";
import { getChain } from "@/lib/chains";
import type { DeployConfig } from "@/lib/types";

type Props = {
  config: DeployConfig;
};

export function Step5Schema({ config }: Props) {
  const safe = config.token.name.replace(/[^a-zA-Z0-9]/g, "") || "Token";
  const chain = getChain(config.chainId);
  const json = exportJson(config);
  const yamlStr = exportYaml(config);
  const sol = exportSolidity(config);
  const foundry = exportFoundryScript(config);
  const hardhat = exportHardhatScript(config);
  const abiDoc = exportAbiDoc(config);
  const verifyEntries = exportVerifyCommands(config);
  const verifyText =
    `# Block-explorer verification commands\n` +
    `# Set ${chain?.verifyApiEnv ?? "ETHERSCAN_API_KEY"} first.\n\n` +
    verifyEntries
      .map(
        (v) =>
          `# ${v.label} — ${v.signature} ( ${v.args.join(", ")} )\n` +
          `# Foundry:\n${v.foundryCmd}\n\n` +
          `# Hardhat:\n${v.hardhatCmd}`,
      )
      .join("\n\n");

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm">
            All artifacts below are derived from the schema. Commit them to source control to
            make the deploy reproducible across CI/CD.
          </p>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">
            schema v{config.schemaVersion} · generated {config.generatedAt}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => downloadZip(config)}
          className="gap-1.5"
          data-testid="button-download-all"
        >
          <Download className="h-4 w-4" /> Download all
        </Button>
      </div>

      <Tabs defaultValue="json" className="w-full">
        <TabsList className="flex w-full flex-wrap justify-start gap-1 bg-secondary/60 p-1">
          <TabsTrigger value="json" className="gap-1.5" data-testid="tab-json">
            <FileJson className="h-3.5 w-3.5" /> JSON
          </TabsTrigger>
          <TabsTrigger value="yaml" className="gap-1.5" data-testid="tab-yaml">
            <FileText className="h-3.5 w-3.5" /> YAML
          </TabsTrigger>
          <TabsTrigger value="solidity" className="gap-1.5" data-testid="tab-solidity">
            <FileCode className="h-3.5 w-3.5" /> Solidity
          </TabsTrigger>
          <TabsTrigger value="foundry" className="gap-1.5" data-testid="tab-foundry">
            <Hammer className="h-3.5 w-3.5" /> Foundry
          </TabsTrigger>
          <TabsTrigger value="hardhat" className="gap-1.5" data-testid="tab-hardhat">
            <Wrench className="h-3.5 w-3.5" /> Hardhat
          </TabsTrigger>
          <TabsTrigger value="verify" className="gap-1.5" data-testid="tab-verify">
            <ShieldCheck className="h-3.5 w-3.5" /> Verify
          </TabsTrigger>
          <TabsTrigger value="readme" className="gap-1.5" data-testid="tab-readme">
            <FileText className="h-3.5 w-3.5" /> README
          </TabsTrigger>
        </TabsList>

        <TabsContent value="json" className="mt-4">
          <CodeBlock
            code={json}
            language="json"
            filename={`${safe}.config.json`}
            testId="code-json"
          />
        </TabsContent>
        <TabsContent value="yaml" className="mt-4">
          <CodeBlock
            code={yamlStr}
            language="yaml"
            filename={`${safe}.config.yaml`}
            testId="code-yaml"
          />
        </TabsContent>
        <TabsContent value="solidity" className="mt-4">
          <CodeBlock
            code={sol}
            language="solidity"
            filename={`${safe}.sol`}
            testId="code-solidity"
          />
        </TabsContent>
        <TabsContent value="foundry" className="mt-4">
          <CodeBlock
            code={foundry}
            language="solidity"
            filename={`Deploy${safe}.s.sol`}
            testId="code-foundry"
          />
        </TabsContent>
        <TabsContent value="hardhat" className="mt-4">
          <CodeBlock
            code={hardhat}
            language="javascript"
            filename="deploy.js"
            testId="code-hardhat"
          />
        </TabsContent>
        <TabsContent value="verify" className="mt-4">
          <CodeBlock
            code={verifyText}
            language="bash"
            filename={`verify-${safe}.sh`}
            testId="code-verify"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Set <code className="rounded bg-secondary/50 px-1 font-mono">{chain?.verifyApiEnv ?? "ETHERSCAN_API_KEY"}</code> first.
            Replace each <code className="rounded bg-secondary/50 px-1 font-mono">&lt;…_ADDRESS&gt;</code>{" "}
            with the address logged by the deploy script. Constructor args are already ABI-encoded.
          </p>
        </TabsContent>
        <TabsContent value="readme" className="mt-4">
          <CodeBlock
            code={abiDoc}
            language="markdown"
            filename={`README-${safe}.md`}
            testId="code-readme"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
