// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ListingRegistry} from "../src/ListingRegistry.sol";
import {EscrowManager} from "../src/EscrowManager.sol";
import {FeeVault} from "../src/FeeVault.sol";
import {MockUSDC} from "../src/mocks/MockUSDC.sol";
import {IListingRegistry} from "../src/interfaces/IListingRegistry.sol";
import {IEscrowManager} from "../src/interfaces/IEscrowManager.sol";
import {TestBase} from "./TestBase.sol";

contract EscrowManagerTest is TestBase {
    uint256 internal constant LISTING_PRICE = 100e6;
    uint256 internal constant FEE_BPS = 150;
    uint64 internal constant CONFIRM_WINDOW = 3 days;

    address internal seller = makeAddr("seller");
    address internal buyer = makeAddr("buyer");
    address internal treasury = makeAddr("treasury");

    ListingRegistry internal listingRegistry;
    EscrowManager internal escrowManager;
    FeeVault internal feeVault;
    MockUSDC internal usdc;

    function setUp() external {
        usdc = new MockUSDC();
        feeVault = new FeeVault(treasury);
        listingRegistry = new ListingRegistry(address(this));
        escrowManager = new EscrowManager(
            address(listingRegistry), address(usdc), address(feeVault), FEE_BPS, CONFIRM_WINDOW
        );
        listingRegistry.setEscrowManager(address(escrowManager));

        usdc.mint(buyer, 500e6);
    }

    function testFundEscrowMarksListingUnderOffer() external {
        uint256 listingId = _createListing();

        vm.startPrank(buyer);
        usdc.approve(address(escrowManager), LISTING_PRICE);
        uint256 escrowId = escrowManager.fundEscrow(listingId);
        vm.stopPrank();

        IListingRegistry.Listing memory listing = listingRegistry.getListing(listingId);
        IEscrowManager.Escrow memory escrow = escrowManager.getEscrow(escrowId);

        assertEq(uint256(listing.status), uint256(IListingRegistry.ListingStatus.UNDER_OFFER));
        assertEq(escrow.listingId, listingId);
        assertEq(escrow.amount, LISTING_PRICE);
        assertEq(usdc.balanceOf(address(escrowManager)), LISTING_PRICE);
    }

    function testConfirmDeliveryReleasesFundsAndFees() external {
        uint256 listingId = _createListing();

        vm.startPrank(buyer);
        usdc.approve(address(escrowManager), LISTING_PRICE);
        uint256 escrowId = escrowManager.fundEscrow(listingId);
        escrowManager.confirmDelivery(escrowId);
        vm.stopPrank();

        uint256 feeAmount = (LISTING_PRICE * FEE_BPS) / 10_000;
        uint256 sellerAmount = LISTING_PRICE - feeAmount;
        IEscrowManager.Escrow memory escrow = escrowManager.getEscrow(escrowId);

        assertEq(uint256(escrow.state), uint256(IEscrowManager.EscrowState.RELEASED));
        assertEq(usdc.balanceOf(seller), sellerAmount);
        assertEq(usdc.balanceOf(address(feeVault)), feeAmount);
    }

    function testAutoReleaseAfterDeadline() external {
        uint256 listingId = _createListing();

        vm.prank(buyer);
        usdc.approve(address(escrowManager), LISTING_PRICE);
        vm.prank(buyer);
        uint256 escrowId = escrowManager.fundEscrow(listingId);

        vm.warp(block.timestamp + CONFIRM_WINDOW + 1);
        escrowManager.autoRelease(escrowId);

        IEscrowManager.Escrow memory escrow = escrowManager.getEscrow(escrowId);
        assertEq(uint256(escrow.state), uint256(IEscrowManager.EscrowState.RELEASED));
    }

    function testRaiseDisputeMovesEscrowToDisputed() external {
        uint256 listingId = _createListing();

        vm.startPrank(buyer);
        usdc.approve(address(escrowManager), LISTING_PRICE);
        uint256 escrowId = escrowManager.fundEscrow(listingId);
        escrowManager.raiseDispute(escrowId, keccak256("damaged-item"));
        vm.stopPrank();

        IEscrowManager.Escrow memory escrow = escrowManager.getEscrow(escrowId);
        assertEq(uint256(escrow.state), uint256(IEscrowManager.EscrowState.DISPUTED));
    }

    function _createListing() internal returns (uint256 listingId) {
        vm.prank(seller);
        listingId = listingRegistry.createListing(
            IListingRegistry.ListingCategory.GADGET,
            LISTING_PRICE,
            keccak256("listing-metadata"),
            uint64(block.timestamp + 30 days),
            false,
            8
        );
    }
}
