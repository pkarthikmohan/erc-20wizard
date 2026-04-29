import {
  ContractFactory,
  Contract,
  parseUnits,
  type TransactionReceipt,
} from "ethers";
import tokenArtifact from "./wizard-token-artifact.json";
import vestingArtifact from "./wizard-vesting-artifact.json";
import vestingCliffArtifact from "./wizard-vesting-cliff-artifact.json";
import { getChain } from "./chains";
import { switchInjectedChain, isAddress, type WalletConnection } from "./web3";
import type { DeployConfig, VestingScheduleConfig } from "./types";

export type VestingDeploymentResult = {
  index: number;
  beneficiary: string;
  amountWhole: string;
  walletAddress: string;
  deployTxHash: string;
  fundingTxHash: string;
  cliffSeconds: number;
  durationSeconds: number;
  startTimestamp: number;
  explorerAddressUrl: string;
};

export type DeployResult = {
  address: string;
  txHash: string;
  blockNumber: number;
  explorerTxUrl: string;
  explorerAddressUrl: string;
  vestingWallets?: VestingDeploymentResult[];
};

export type DeployBlocker = {
  ok: false;
  reason: string;
};

export type DeployProgress = (event: DeployProgressEvent) => void;

export type DeployProgressEvent =
  | { kind: "phase"; message: string }
  | {
      kind: "tokenDeployed";
      address: string;
      txHash: string;
      blockNumber: number;
    }
  | {
      kind: "vestingDeployStart";
      index: number;
      total: number;
      beneficiary: string;
    }
  | {
      kind: "vestingDeployed";
      index: number;
      total: number;
      walletAddress: string;
      txHash: string;
    }
  | {
      kind: "vestingFunded";
      index: number;
      total: number;
      walletAddress: string;
      amountWhole: string;
      txHash: string;
    };

export function checkBrowserDeployable(
  config: DeployConfig,
): { ok: true } | DeployBlocker {
  if (config.token.pausable) {
    return {
      ok: false,
      reason:
        "Pausable is enabled — the in-browser deploy uses a fixed feature set (mintable + burnable + permit). Use the exported Foundry / Hardhat script for pausable.",
    };
  }
  if (config.token.decimals !== 18) {
    return {
      ok: false,
      reason: `Custom decimals (${config.token.decimals}) — the in-browser deploy uses 18. Use the exported script for non-18 decimals.`,
    };
  }
  if (config.vesting.enabled) {
    const totalSupplyWhole = config.token.initialSupply.replace(/[, _]/g, "");
    if (!/^\d+$/.test(totalSupplyWhole)) {
      return {
        ok: false,
        reason: `Initial supply "${config.token.initialSupply}" is not a whole number.`,
      };
    }
    let total = 0n;
    try {
      total = BigInt(totalSupplyWhole);
    } catch {
      return {
        ok: false,
        reason: `Initial supply "${config.token.initialSupply}" is not a valid integer.`,
      };
    }
    let allocated = 0n;
    for (const [i, s] of config.vesting.schedules.entries()) {
      if (!isAddress(s.beneficiary)) {
        return {
          ok: false,
          reason: `Schedule ${i + 1}: beneficiary is not a valid 0x address.`,
        };
      }
      const amt = (s.amount || "0").replace(/[, _]/g, "");
      if (!/^\d+$/.test(amt) || amt === "0") {
        return {
          ok: false,
          reason: `Schedule ${i + 1}: amount must be a positive whole number of tokens.`,
        };
      }
      if (s.durationSeconds <= 0) {
        return {
          ok: false,
          reason: `Schedule ${i + 1}: durationSeconds must be > 0.`,
        };
      }
      if (s.cliffSeconds < 0 || s.cliffSeconds > s.durationSeconds) {
        return {
          ok: false,
          reason: `Schedule ${i + 1}: cliffSeconds must be between 0 and durationSeconds.`,
        };
      }
      allocated += BigInt(amt);
    }
    if (allocated > total) {
      return {
        ok: false,
        reason: `Vesting allocates ${allocated.toString()} tokens but total supply is only ${total.toString()}. Increase supply or reduce schedules.`,
      };
    }
  }
  return { ok: true };
}

export async function deployTokenFromBrowser(
  config: DeployConfig,
  wallet: WalletConnection,
  onProgress?: DeployProgress,
): Promise<DeployResult> {
  const chain = getChain(config.chainId);
  if (!chain) throw new Error(`Unknown chain ${config.chainId}`);

  // For injected wallets, ask MetaMask to switch to the target chain
  // before broadcasting. RPC-key wallets are already pinned to a chain.
  if (wallet.kind === "injected" && wallet.chainId !== chain.id) {
    await switchInjectedChain(chain);
  }

  const owner = config.token.owner?.trim() || wallet.address;
  const supplyWhole = config.token.initialSupply.replace(/[, _]/g, "");
  if (!/^\d+$/.test(supplyWhole)) {
    throw new Error(
      `Initial supply must be a whole number, got "${config.token.initialSupply}"`,
    );
  }
  let supplyBig: bigint;
  try {
    supplyBig = BigInt(supplyWhole);
  } catch {
    throw new Error(
      `Initial supply is not a valid integer: "${config.token.initialSupply}"`,
    );
  }
  parseUnits(supplyWhole, 18); // throws if overflow

  onProgress?.({ kind: "phase", message: "Deploying token contract…" });

  const factory = new ContractFactory(
    tokenArtifact.abi,
    tokenArtifact.bytecode,
    wallet.signer,
  );
  const contract = await factory.deploy(
    config.token.name,
    config.token.symbol,
    supplyBig,
    owner,
  );

  const tx = contract.deploymentTransaction();
  if (!tx) throw new Error("Deployment transaction was not created by the wallet.");

  const receipt: TransactionReceipt | null = await tx.wait();
  if (!receipt) throw new Error("Deployment transaction was dropped by the network.");

  const tokenAddress = await contract.getAddress();
  const explorerBase = chain.explorer.replace(/\/$/, "");

  onProgress?.({
    kind: "tokenDeployed",
    address: tokenAddress,
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
  });

  // Vesting wallets — multi-tx flow.
  let vestingWallets: VestingDeploymentResult[] | undefined;
  if (config.vesting.enabled && config.vesting.schedules.length > 0) {
    // Owner (the recipient of the initial supply) is the only address that
    // holds tokens at this point. Funding transfers must come from it.
    if (owner.toLowerCase() !== wallet.address.toLowerCase()) {
      throw new Error(
        `Vesting requires the connected wallet (${wallet.address}) to be the token owner. The configured owner is ${owner}. Either set owner = signer or fund the schedules manually after deploy.`,
      );
    }

    const tokenContract = new Contract(
      tokenAddress,
      [
        "function transfer(address to, uint256 amount) returns (bool)",
        "function decimals() view returns (uint8)",
      ],
      wallet.signer,
    );

    vestingWallets = [];
    const total = config.vesting.schedules.length;
    const startTs = config.vesting.startTimestamp;

    for (let i = 0; i < total; i++) {
      const s = config.vesting.schedules[i] as VestingScheduleConfig;
      onProgress?.({
        kind: "vestingDeployStart",
        index: i,
        total,
        beneficiary: s.beneficiary,
      });
      onProgress?.({
        kind: "phase",
        message: `Deploying vesting wallet ${i + 1}/${total}…`,
      });

      const useCliff = s.cliffSeconds > 0;
      const vfFactory = new ContractFactory(
        useCliff ? vestingCliffArtifact.abi : vestingArtifact.abi,
        useCliff ? vestingCliffArtifact.bytecode : vestingArtifact.bytecode,
        wallet.signer,
      );
      const args: unknown[] = useCliff
        ? [s.beneficiary, startTs, s.durationSeconds, s.cliffSeconds]
        : [s.beneficiary, startTs, s.durationSeconds];
      const vw = await vfFactory.deploy(...args);
      const vwTx = vw.deploymentTransaction();
      if (!vwTx)
        throw new Error(
          `Vesting wallet ${i + 1}: deploy tx not created by wallet.`,
        );
      const vwReceipt = await vwTx.wait();
      if (!vwReceipt)
        throw new Error(`Vesting wallet ${i + 1}: deploy tx dropped.`);
      const vwAddress = await vw.getAddress();

      onProgress?.({
        kind: "vestingDeployed",
        index: i,
        total,
        walletAddress: vwAddress,
        txHash: vwReceipt.hash,
      });
      onProgress?.({
        kind: "phase",
        message: `Funding vesting wallet ${i + 1}/${total}…`,
      });

      const amountWhole = (s.amount || "0").replace(/[, _]/g, "");
      const amountBase = parseUnits(amountWhole, 18);
      const fundTx = await tokenContract.transfer(vwAddress, amountBase);
      const fundReceipt = await fundTx.wait();
      if (!fundReceipt)
        throw new Error(`Vesting wallet ${i + 1}: funding tx dropped.`);

      onProgress?.({
        kind: "vestingFunded",
        index: i,
        total,
        walletAddress: vwAddress,
        amountWhole,
        txHash: fundReceipt.hash,
      });

      vestingWallets.push({
        index: i,
        beneficiary: s.beneficiary,
        amountWhole,
        walletAddress: vwAddress,
        deployTxHash: vwReceipt.hash,
        fundingTxHash: fundReceipt.hash,
        cliffSeconds: s.cliffSeconds,
        durationSeconds: s.durationSeconds,
        startTimestamp: startTs,
        explorerAddressUrl: `${explorerBase}/address/${vwAddress}`,
      });
    }
  }

  return {
    address: tokenAddress,
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    explorerTxUrl: `${explorerBase}/tx/${receipt.hash}`,
    explorerAddressUrl: `${explorerBase}/address/${tokenAddress}`,
    vestingWallets,
  };
}
