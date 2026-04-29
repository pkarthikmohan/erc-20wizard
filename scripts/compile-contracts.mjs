#!/usr/bin/env node
/**
 * Compiles compiler/*.sol with solc + OpenZeppelin imports resolved
 * from node_modules, and writes one JSON artifact per contract under
 * src/lib/.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import solc from "solc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");

const compilerDir = path.join(root, "compiler");
const outDir = path.join(root, "src", "lib");

const TARGETS = [
  { source: "WizardToken.sol", contract: "WizardToken", out: "wizard-token-artifact.json" },
  { source: "WizardVesting.sol", contract: "WizardVesting", out: "wizard-vesting-artifact.json" },
  {
    source: "WizardVestingCliff.sol",
    contract: "WizardVestingCliff",
    out: "wizard-vesting-cliff-artifact.json",
  },
];

function findImport(importPath) {
  const candidates = [
    path.join(root, "node_modules", importPath),
    path.join(root, "..", "..", "node_modules", importPath),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return { contents: fs.readFileSync(c, "utf-8") };
    }
  }
  return { error: `File not found: ${importPath}` };
}

const sources = {};
for (const t of TARGETS) {
  sources[t.source] = { content: fs.readFileSync(path.join(compilerDir, t.source), "utf-8") };
}

const input = {
  language: "Solidity",
  sources,
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: "cancun",
    outputSelection: {
      "*": {
        "*": ["abi", "evm.bytecode.object", "metadata"],
      },
    },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImport }));

if (output.errors) {
  const fatal = output.errors.filter((e) => e.severity === "error");
  for (const e of output.errors) {
    process.stderr.write(`${e.severity}: ${e.formattedMessage}\n`);
  }
  if (fatal.length > 0) {
    process.exit(1);
  }
}

for (const t of TARGETS) {
  const contract = output.contracts?.[t.source]?.[t.contract];
  if (!contract) {
    console.error(`${t.contract} missing from compilation output`);
    process.exit(1);
  }
  const artifact = {
    contractName: t.contract,
    compiler: { name: "solc", version: solc.version() },
    abi: contract.abi,
    bytecode: "0x" + contract.evm.bytecode.object,
    bytecodeSize: contract.evm.bytecode.object.length / 2,
  };
  const outPath = path.join(outDir, t.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(artifact, null, 2));
  console.log(`Wrote ${outPath} — ${artifact.bytecodeSize} bytes`);
}

console.log(`solc ${solc.version()}`);
