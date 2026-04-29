export type Chain = {
  id: number;
  name: string;
  shortName: string;
  /** Chain name recognised by `forge verify-contract --chain <name>`. */
  foundryName: string;
  /**
   * Env var the deploy script should read for the explorer API key.
   * Etherscan V2 (Q4 2024+) uses a single unified key across all
   * Etherscan-family chains, so we default to ETHERSCAN_API_KEY.
   */
  verifyApiEnv: string;
  testnet: boolean;
  rpc: string;
  explorer: string;
  currency: string;
  hexId: string;
};

export const CHAINS: Chain[] = [
  {
    id: 11155111,
    name: "Ethereum Sepolia",
    shortName: "sepolia",
    foundryName: "sepolia",
    verifyApiEnv: "ETHERSCAN_API_KEY",
    testnet: true,
    rpc: "https://ethereum-sepolia-rpc.publicnode.com",
    explorer: "https://sepolia.etherscan.io",
    currency: "ETH",
    hexId: "0xaa36a7",
  },
  {
    id: 1,
    name: "Ethereum Mainnet",
    shortName: "mainnet",
    foundryName: "mainnet",
    verifyApiEnv: "ETHERSCAN_API_KEY",
    testnet: false,
    rpc: "https://ethereum-rpc.publicnode.com",
    explorer: "https://etherscan.io",
    currency: "ETH",
    hexId: "0x1",
  },
  {
    id: 80002,
    name: "Polygon Amoy",
    shortName: "amoy",
    foundryName: "polygon-amoy",
    verifyApiEnv: "ETHERSCAN_API_KEY",
    testnet: true,
    rpc: "https://rpc-amoy.polygon.technology",
    explorer: "https://amoy.polygonscan.com",
    currency: "MATIC",
    hexId: "0x13882",
  },
  {
    id: 137,
    name: "Polygon Mainnet",
    shortName: "polygon",
    foundryName: "polygon",
    verifyApiEnv: "ETHERSCAN_API_KEY",
    testnet: false,
    rpc: "https://polygon-rpc.com",
    explorer: "https://polygonscan.com",
    currency: "MATIC",
    hexId: "0x89",
  },
  {
    id: 84532,
    name: "Base Sepolia",
    shortName: "base-sepolia",
    foundryName: "base-sepolia",
    verifyApiEnv: "ETHERSCAN_API_KEY",
    testnet: true,
    rpc: "https://sepolia.base.org",
    explorer: "https://sepolia.basescan.org",
    currency: "ETH",
    hexId: "0x14a34",
  },
  {
    id: 8453,
    name: "Base Mainnet",
    shortName: "base",
    foundryName: "base",
    verifyApiEnv: "ETHERSCAN_API_KEY",
    testnet: false,
    rpc: "https://mainnet.base.org",
    explorer: "https://basescan.org",
    currency: "ETH",
    hexId: "0x2105",
  },
  {
    id: 11155420,
    name: "Optimism Sepolia",
    shortName: "op-sepolia",
    foundryName: "optimism-sepolia",
    verifyApiEnv: "ETHERSCAN_API_KEY",
    testnet: true,
    rpc: "https://sepolia.optimism.io",
    explorer: "https://sepolia-optimism.etherscan.io",
    currency: "ETH",
    hexId: "0xaa37dc",
  },
  {
    id: 10,
    name: "Optimism Mainnet",
    shortName: "optimism",
    foundryName: "optimism",
    verifyApiEnv: "ETHERSCAN_API_KEY",
    testnet: false,
    rpc: "https://mainnet.optimism.io",
    explorer: "https://optimistic.etherscan.io",
    currency: "ETH",
    hexId: "0xa",
  },
];

export function getChain(id: number): Chain | undefined {
  return CHAINS.find((c) => c.id === id);
}
