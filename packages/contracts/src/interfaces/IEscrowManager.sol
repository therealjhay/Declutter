// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IEscrowManager {
    enum EscrowState {
        FUNDED,
        CONFIRMED,
        RELEASED,
        REFUNDED,
        DISPUTED
    }

    struct Escrow {
        uint256 escrowId;
        uint256 listingId;
        address buyer;
        address seller;
        uint256 amount;
        EscrowState state;
        uint64 fundedAt;
        uint64 confirmDeadline;
        address arbitrator;
        bool stablecoin;
        address tokenAddress;
    }

    function getEscrow(uint256 escrowId) external view returns (Escrow memory);
}
