// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/finance/VestingWalletCliff.sol";

/// @title WizardVestingCliff
/// @notice Vesting wallet with a cliff (OZ >= 5.1). Used by the in-browser
///         deploy flow when a schedule has cliffSeconds > 0.
contract WizardVestingCliff is VestingWalletCliff {
    constructor(
        address beneficiary,
        uint64 startTimestamp,
        uint64 durationSeconds,
        uint64 cliffSeconds
    )
        VestingWallet(beneficiary, startTimestamp, durationSeconds)
        VestingWalletCliff(cliffSeconds)
    {}
}
