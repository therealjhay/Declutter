// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20Minimal {
    function transfer(address to, uint256 amount) external returns (bool);
}

contract FeeVault {
    error NotOwner();
    error TransferFailed();

    address public owner;

    constructor(address owner_) {
        owner = owner_;
    }

    receive() external payable {}

    function withdrawNative(address payable to, uint256 amount) external {
        if (msg.sender != owner) revert NotOwner();

        (bool ok,) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
    }

    function withdrawToken(address token, address to, uint256 amount) external {
        if (msg.sender != owner) revert NotOwner();
        if (!IERC20Minimal(token).transfer(to, amount)) revert TransferFailed();
    }
}
