// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/// @title WizardToken
/// @notice Canonical mintable + burnable + permit ERC-20 used by the
///         in-browser deploy button of the ERC-20 + Vesting Wizard.
///         Schema-equivalent variants with extra extensions (pausable,
///         custom decimals, vesting wallets) are produced by the exported
///         Foundry / Hardhat scripts.
contract WizardToken is ERC20, Ownable, ERC20Burnable, ERC20Permit {
    constructor(
        string memory name_,
        string memory symbol_,
        uint256 initialSupplyWhole,
        address initialOwner
    )
        ERC20(name_, symbol_)
        Ownable(initialOwner)
        ERC20Permit(name_)
    {
        _mint(initialOwner, initialSupplyWhole * 10 ** decimals());
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
