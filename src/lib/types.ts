export type TokenConfig = {
  name: string;
  symbol: string;
  decimals: number;
  initialSupply: string;
  owner: string;
  mintable: boolean;
  burnable: boolean;
  pausable: boolean;
  permit: boolean;
};

export type VestingScheduleConfig = {
  beneficiary: string;
  amount: string;
  cliffSeconds: number;
  durationSeconds: number;
};

export type VestingConfig = {
  enabled: boolean;
  startTimestamp: number;
  schedules: VestingScheduleConfig[];
};

export type DeployConfig = {
  schemaVersion: string;
  generatedAt: string;
  chainId: number;
  rpcUrl: string;
  token: TokenConfig;
  vesting: VestingConfig;
};

export const defaultTokenConfig: TokenConfig = {
  name: "Acme Token",
  symbol: "ACME",
  decimals: 18,
  initialSupply: "1000000",
  owner: "",
  mintable: true,
  burnable: false,
  pausable: false,
  permit: true,
};

export const defaultVestingConfig: VestingConfig = {
  enabled: false,
  startTimestamp: Math.floor(Date.now() / 1000),
  schedules: [],
};
