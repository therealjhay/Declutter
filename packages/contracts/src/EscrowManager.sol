// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IListingRegistry} from "./interfaces/IListingRegistry.sol";
import {IEscrowManager} from "./interfaces/IEscrowManager.sol";

interface IERC20 {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);

    function transfer(address to, uint256 amount) external returns (bool);
}

contract EscrowManager is IEscrowManager {
    error InvalidEscrowState();
    error OnlyBuyer();
    error EscrowDeadlineNotReached();
    error TransferFailed();
    error InvalidListingSeller();
    error InvalidPaymentToken();

    event EscrowFunded(
        uint256 indexed escrowId,
        uint256 indexed listingId,
        address indexed buyer,
        address seller,
        uint256 amount
    );
    event DeliveryConfirmed(uint256 indexed escrowId);
    event EscrowReleased(uint256 indexed escrowId, uint256 sellerAmount, uint256 feeAmount);
    event DisputeRaised(uint256 indexed escrowId, bytes32 evidenceHash);

    uint256 public constant BPS_DENOMINATOR = 10_000;

    uint256 public nextEscrowId = 1;
    uint256 public immutable feeBps;
    uint64 public immutable defaultConfirmWindow;
    address public immutable stablecoin;
    address public immutable feeVault;
    IListingRegistry public immutable listingRegistry;

    mapping(uint256 => Escrow) private escrows;

    constructor(
        address listingRegistry_,
        address stablecoin_,
        address feeVault_,
        uint256 feeBps_,
        uint64 defaultConfirmWindow_
    ) {
        if (stablecoin_ == address(0)) revert InvalidPaymentToken();

        listingRegistry = IListingRegistry(listingRegistry_);
        stablecoin = stablecoin_;
        feeVault = feeVault_;
        feeBps = feeBps_;
        defaultConfirmWindow = defaultConfirmWindow_;
    }

    function fundEscrow(uint256 listingId) external returns (uint256 escrowId) {
        IListingRegistry.Listing memory listing = listingRegistry.getListing(listingId);
        if (listing.seller == address(0)) revert InvalidListingSeller();

        escrowId = nextEscrowId++;
        escrows[escrowId] = Escrow({
            escrowId: escrowId,
            listingId: listingId,
            buyer: msg.sender,
            seller: listing.seller,
            amount: listing.price,
            state: EscrowState.FUNDED,
            fundedAt: uint64(block.timestamp),
            confirmDeadline: uint64(block.timestamp + defaultConfirmWindow),
            arbitrator: address(0),
            stablecoin: true,
            tokenAddress: stablecoin
        });

        if (!IERC20(stablecoin).transferFrom(msg.sender, address(this), listing.price)) {
            revert TransferFailed();
        }

        listingRegistry.markUnderOffer(listingId, escrowId);
        emit EscrowFunded(escrowId, listingId, msg.sender, listing.seller, listing.price);
    }

    function confirmDelivery(uint256 escrowId) external {
        Escrow storage escrow = escrows[escrowId];
        if (escrow.state != EscrowState.FUNDED) revert InvalidEscrowState();
        if (escrow.buyer != msg.sender) revert OnlyBuyer();

        escrow.state = EscrowState.CONFIRMED;
        emit DeliveryConfirmed(escrowId);
        _release(escrowId);
    }

    function autoRelease(uint256 escrowId) external {
        Escrow storage escrow = escrows[escrowId];
        if (escrow.state != EscrowState.FUNDED) revert InvalidEscrowState();
        if (block.timestamp < escrow.confirmDeadline) revert EscrowDeadlineNotReached();

        _release(escrowId);
    }

    function raiseDispute(uint256 escrowId, bytes32 evidenceHash) external {
        Escrow storage escrow = escrows[escrowId];
        if (escrow.state != EscrowState.FUNDED) revert InvalidEscrowState();
        if (msg.sender != escrow.buyer && msg.sender != escrow.seller) revert OnlyBuyer();

        escrow.state = EscrowState.DISPUTED;
        emit DisputeRaised(escrowId, evidenceHash);
    }

    function getEscrow(uint256 escrowId) external view returns (Escrow memory) {
        return escrows[escrowId];
    }

    function _release(uint256 escrowId) internal {
        Escrow storage escrow = escrows[escrowId];
        uint256 feeAmount = (escrow.amount * feeBps) / BPS_DENOMINATOR;
        uint256 sellerAmount = escrow.amount - feeAmount;

        escrow.state = EscrowState.RELEASED;

        if (!IERC20(stablecoin).transfer(escrow.seller, sellerAmount)) revert TransferFailed();
        if (feeAmount > 0 && !IERC20(stablecoin).transfer(feeVault, feeAmount)) {
            revert TransferFailed();
        }

        emit EscrowReleased(escrowId, sellerAmount, feeAmount);
    }
}
