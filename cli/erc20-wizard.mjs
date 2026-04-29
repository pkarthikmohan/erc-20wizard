#!/usr/bin/env node
/**
 * erc20-wizard CLI — headless deploy from a saved schema.
 *
 * Uses the same precompiled bytecode that the in-browser Deploy
 * button uses (mintable + burnable + permit, decimals=18). For
 * pausable / custom-decimals / vesting builds, use the exported
 * Foundry / Hardhat scripts from Step 5.
 *
 * Usage:
 *   node cli/erc20-wizard.mjs deploy \
 *     --config ./MyDAOToken.config.json \
 *     --rpc    https://ethereum-sepolia-rpc.publicnode.com \
 *     --private-key 0xYOUR_KEY                 # or set ERC20_WIZARD_KEY env var
 *
 *   node cli/erc20-wizard.mjs deploy --config ./token.yaml --dry-run
 *
 * Output is line-delimited JSON ({ event, ... }) so it pipes
 * cleanly into CI logs and tools like `jq`.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { JsonRpcProvider, Wallet, ContractFactory, formatEther } from "ethers";
import yaml from "js-yaml";

const DEFAULT_ARTIFACT_PATHS = [
  resolve(new URL(".", import.meta.url).pathname, "..", "src", "lib", "wizard-token-artifact.json"),
  resolve(process.cwd(), "wizard-token-artifact.json"),
  resolve(process.cwd(), "src", "lib", "wizard-token-artifact.json"),
];

function findArtifact(custom) {
  if (custom) return resolve(process.cwd(), custom);
  for (const p of DEFAULT_ARTIFACT_PATHS) if (existsSync(p)) return p;
  return DEFAULT_ARTIFACT_PATHS[0];
}

function emit(event, payload = {}) {
  process.stdout.write(JSON.stringify({ event, ...payload }) + "\n");
}

function fail(message, extra = {}) {
  process.stderr.write(JSON.stringify({ event: "error", message, ...extra }) + "\n");
  process.exit(1);
}

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) {
        out[key] = true;
      } else {
        out[key] = next;
        i++;
      }
    } else {
      out._.push(arg);
    }
  }
  return out;
}

function loadConfig(path) {
  const abs = resolve(process.cwd(), path);
  if (!existsSync(abs)) fail(`config not found: ${abs}`);
  const text = readFileSync(abs, "utf8");
  if (path.endsWith(".yaml") || path.endsWith(".yml")) return yaml.load(text);
  return JSON.parse(text);
}

function checkSupported(cfg) {
  const reasons = [];
  if (cfg.token?.pausable) reasons.push("token.pausable=true");
  if (cfg.token?.decimals !== 18) reasons.push(`token.decimals=${cfg.token?.decimals}`);
  if (cfg.vesting?.enabled) reasons.push("vesting.enabled=true");
  if (reasons.length) {
    fail(
      `This config uses features the canonical CLI build does not support: ${reasons.join(", ")}. ` +
        `Use the exported Foundry / Hardhat script for full schema parity.`,
      { unsupported: reasons },
    );
  }
}

async function deploy(args) {
  if (!args.config) fail("missing --config <path>");
  if (!args.rpc) fail("missing --rpc <url>");
  const key = args["private-key"] || process.env.ERC20_WIZARD_KEY;
  if (!key) fail("missing --private-key <0x...> or ERC20_WIZARD_KEY env var");

  const cfg = loadConfig(args.config);
  checkSupported(cfg);

  const artifactPath = findArtifact(args.artifact);
  if (!existsSync(artifactPath))
    fail(
      `artifact not found at ${artifactPath}. Pass --artifact <path> or place wizard-token-artifact.json next to this script.`,
    );
  const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));

  const provider = new JsonRpcProvider(args.rpc, cfg.chainId);
  const wallet = new Wallet(key.startsWith("0x") ? key : `0x${key}`, provider);
  const owner = (cfg.token?.owner || "").trim() || wallet.address;
  const supply = String(cfg.token?.initialSupply ?? "").replace(/[, _]/g, "");
  if (!/^\d+$/.test(supply)) fail(`token.initialSupply must be a whole number, got "${supply}"`);

  const network = await provider.getNetwork();
  if (Number(network.chainId) !== Number(cfg.chainId))
    fail(
      `RPC reports chainId=${network.chainId} but config expects ${cfg.chainId}. Refusing to deploy.`,
    );

  emit("config", {
    chainId: cfg.chainId,
    name: cfg.token?.name,
    symbol: cfg.token?.symbol,
    supply,
    owner,
    deployer: wallet.address,
  });

  const factory = new ContractFactory(artifact.abi, artifact.bytecode, wallet);

  // Dry run: estimate deploy gas without sending.
  const deployTx = await factory.getDeployTransaction(
    cfg.token.name,
    cfg.token.symbol,
    BigInt(supply),
    owner,
  );
  const gas = await provider.estimateGas({ ...deployTx, from: wallet.address });
  const fee = await provider.getFeeData();
  const gasPrice = fee.maxFeePerGas ?? fee.gasPrice ?? 0n;
  const estFeeWei = gasPrice * gas;
  emit("dryRun", {
    gas: gas.toString(),
    gasPriceGwei: (Number(gasPrice) / 1e9).toFixed(2),
    estFeeEth: formatEther(estFeeWei),
  });

  if (args["dry-run"]) {
    emit("done", { dryRun: true });
    return;
  }

  const balance = await provider.getBalance(wallet.address);
  if (balance < estFeeWei)
    fail(
      `signer balance ${formatEther(balance)} < estimated fee ${formatEther(estFeeWei)}. Top up first.`,
    );

  emit("broadcasting", {});
  const contract = await factory.deploy(
    cfg.token.name,
    cfg.token.symbol,
    BigInt(supply),
    owner,
  );
  const tx = contract.deploymentTransaction();
  emit("pending", { txHash: tx?.hash });
  const receipt = await tx.wait();
  emit("deployed", {
    address: await contract.getAddress(),
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    gasUsed: receipt.gasUsed.toString(),
  });
}

const args = parseArgs(process.argv.slice(2));
const cmd = args._[0];

if (cmd === "deploy") {
  deploy(args).catch((e) => fail(e.message));
} else {
  process.stdout.write(
    [
      "erc20-wizard CLI",
      "",
      "Commands:",
      "  deploy --config <path> --rpc <url> --private-key <0x...> [--dry-run]",
      "",
      "Examples:",
      "  node cli/erc20-wizard.mjs deploy --config ./MyDAOToken.config.json \\",
      "    --rpc https://ethereum-sepolia-rpc.publicnode.com \\",
      "    --private-key $ERC20_WIZARD_KEY --dry-run",
      "",
    ].join("\n"),
  );
  process.exit(cmd ? 1 : 0);
}
