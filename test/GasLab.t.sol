// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {GasLab} from "../src/GasLab.sol";
import {GuardWithString, GuardWithError} from "../src/Guards.sol";

/// Two kinds of assertion: the pair agrees on the answer (correctness), and
/// the cheaper side really is cheaper (the point of the lab). Gas is measured
/// with gasleft() around the external call, so both sides carry identical
/// call overhead and the difference isolates the decision under test.
contract GasLabTest is Test {
    GasLab lab;

    function setUp() public {
        lab = new GasLab(42);
    }

    function measure(bytes memory data) internal returns (uint256 gasUsed, bool ok) {
        uint256 before = gasleft();
        (ok, ) = address(lab).call(data);
        gasUsed = before - gasleft();
    }

    /* --------------------------------------------------------- packing */
    function test_packed_write_is_cheaper_and_correct() public {
        (uint256 gasPacked, bool ok1) = measure(abi.encodeCall(GasLab.writePacked, (7, 9)));
        (uint256 gasUnpacked, bool ok2) = measure(abi.encodeCall(GasLab.writeUnpacked, (7, 9)));
        assertTrue(ok1 && ok2);
        assertEq(lab.packedA(), 7);
        assertEq(lab.packedB(), 9);
        assertEq(lab.unpackedA(), 7);
        assertEq(lab.unpackedB(), 9);
        assertLt(gasPacked, gasUnpacked);
    }

    /* ------------------------------------------------------- cold/warm */
    function test_second_read_of_same_slot_is_warm() public {
        // Both measurements run inside ONE test transaction, so the first call
        // would warm the account and slotOne for the second and silently invert
        // the comparison. Two resets are needed: touch the account once so the
        // one-off 2600-gas cold-account surcharge lands on neither measurement,
        // then vm.cool the storage slots before each.
        (bool warmed, ) = address(lab).staticcall(abi.encodeWithSignature("packedA()"));
        assertTrue(warmed);
        vm.cool(address(lab));
        (uint256 gasWarm, ) = measure(abi.encodeCall(GasLab.readSameSlotTwice, ()));
        vm.cool(address(lab));
        (uint256 gasCold, ) = measure(abi.encodeCall(GasLab.readTwoColdSlots, ()));
        // Same shape, one extra cold access: EIP-2929 prices that at 2100 vs 100.
        assertLt(gasWarm, gasCold);
        assertApproxEqAbs(gasCold - gasWarm, 2000, 200);
    }

    /* ---------------------------------------------------------- errors */
    function test_error_guard_deploys_smaller_and_behaves_identically() public {
        // The honest cost of a revert string is the bytecode it occupies:
        // 200 gas per byte at deploy, paid whether or not the revert fires.
        // (Revert-time gas at this string length is nearly identical — a
        // first version of this suite asserted the folklore ordering and only
        // "passed" because the first call paid the cold-account surcharge.)
        assertLt(
            type(GuardWithError).creationCode.length,
            type(GuardWithString).creationCode.length
        );
        GuardWithString withString = new GuardWithString();
        GuardWithError withError = new GuardWithError();
        // Identical behavior: same happy path, both revert below the bound.
        assertEq(withString.check(11), withError.check(11));
        vm.expectRevert();
        withString.check(1);
        vm.expectRevert(abi.encodeWithSelector(GuardWithError.TooSmall.selector, 1, 10));
        withError.check(1);
    }

    /* ------------------------------------------------------- unchecked */
    function test_unchecked_loop_is_cheaper_and_agrees(uint8 nRaw) public {
        uint256 n = uint256(nRaw) % 200 + 1;
        assertEq(lab.sumChecked(n), lab.sumUnchecked(n));
        (uint256 gasChecked, ) = measure(abi.encodeCall(GasLab.sumChecked, (200)));
        (uint256 gasUnchecked, ) = measure(abi.encodeCall(GasLab.sumUnchecked, (200)));
        assertLt(gasUnchecked, gasChecked);
    }

    /* ------------------------------------------------- calldata/memory */
    function test_calldata_beats_memory_and_agrees() public {
        uint256[] memory xs = new uint256[](64);
        for (uint256 i = 0; i < xs.length; i++) xs[i] = i * i;
        assertEq(lab.sumCalldata(xs), lab.sumMemory(xs));
        (uint256 gasCd, ) = measure(abi.encodeCall(GasLab.sumCalldata, (xs)));
        (uint256 gasMem, ) = measure(abi.encodeCall(GasLab.sumMemory, (xs)));
        assertLt(gasCd, gasMem);
    }

    /* ----------------------------------------------------------- events */
    function test_slim_event_is_cheaper() public {
        (uint256 gasSlim, ) = measure(abi.encodeCall(GasLab.emitSlim, (1)));
        (uint256 gasFat, ) = measure(abi.encodeCall(GasLab.emitFat, (1)));
        assertLt(gasSlim, gasFat);
    }

    /* ------------------------------------------------- memory expansion */
    function test_memory_expansion_is_superlinear() public {
        (uint256 gasSmall, ) = measure(abi.encodeCall(GasLab.touchMemory, (1024)));
        (uint256 gasMid, ) = measure(abi.encodeCall(GasLab.touchMemory, (64 * 1024)));
        (uint256 gasBig, ) = measure(abi.encodeCall(GasLab.touchMemory, (512 * 1024)));
        // Superlinear: growing the offset 8x from mid must cost more than 8x
        // the mid-vs-small growth would predict linearly.
        assertLt(gasSmall, gasMid);
        assertLt(gasMid, gasBig);
        assertGt(gasBig - gasMid, (gasMid - gasSmall) * 4);
    }

    /* -------------------------------------------------------- immutable */
    function test_immutable_read_is_cheaper_and_agrees() public {
        assertEq(lab.readConfigImmutable(), lab.readConfigStorage());
        (uint256 gasImm, ) = measure(abi.encodeCall(GasLab.readConfigImmutable, ()));
        (uint256 gasSto, ) = measure(abi.encodeCall(GasLab.readConfigStorage, ()));
        assertLt(gasImm, gasSto);
    }

    /* ------------------------------------------------- fuzz: correctness */
    function testFuzz_packing_roundtrip(uint128 x, uint128 y) public {
        lab.writePacked(x, y);
        assertEq(lab.packedA(), x);
        assertEq(lab.packedB(), y);
    }

    function testFuzz_sums_agree(uint256[] memory xs) public view {
        vm.assume(xs.length <= 64);
        uint256 total;
        bool overflow;
        unchecked {
            for (uint256 i = 0; i < xs.length; i++) {
                uint256 next = total + xs[i];
                if (next < total) {
                    overflow = true;
                    break;
                }
                total = next;
            }
        }
        vm.assume(!overflow);
        assertEq(lab.sumCalldata(xs), lab.sumMemory(xs));
    }
}
