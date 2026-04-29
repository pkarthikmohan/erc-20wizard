// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/finance/VestingWallet.sol";

/// @title WizardVesting
/// @notice Linear vesting wallet (no cliff) used by the in-browser deploy
///         flow when a schedule has cliffSeconds == 0. Mirrors the export
///         produced by the Foundry / Hardhat scripts.
contract WizardVesting is VestingWallet {
    constructor(
        address beneficiary,
        uint64 startTimestamp,
        uint64 durationSeconds
    ) VestingWallet(beneficiary, startTimestamp, durationSeconds) {}
}
