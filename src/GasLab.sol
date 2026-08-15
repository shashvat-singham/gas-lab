// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title GasLab — paired implementations of the same task, one belief each.
/// @notice Every pair differs in exactly one decision, so the gas difference
///         between its two functions measures that decision and nothing else.
///         The web app runs this compiled bytecode in an in-browser EVM and
///         reports the gas the interpreter actually charged; the Foundry suite
///         asserts the orderings hold and that both sides agree on the answer.
contract GasLab {
    /* ---------------------------------------------- 1 · storage packing */
    // Two 128-bit fields declared adjacently share one 256-bit slot…
    uint128 public packedA;
    uint128 public packedB;
    // …two full-width fields cannot.
    uint256 public unpackedA;
    uint256 public unpackedB;

    function writePacked(uint128 x, uint128 y) external {
        packedA = x;
        packedB = y;
    }

    function writeUnpacked(uint256 x, uint256 y) external {
        unpackedA = x;
        unpackedB = y;
    }

    /* ------------------------------------------- 2 · cold vs warm SLOAD */
    uint256 private slotOne = 1;
    uint256 private slotTwo = 2;

    // Assembly on purpose: solc would cache the repeated read in a stack
    // variable and the experiment would silently measure nothing.
    function readSameSlotTwice() external view returns (uint256 r) {
        assembly {
            r := add(sload(slotOne.slot), sload(slotOne.slot))
        }
    }

    function readTwoColdSlots() external view returns (uint256 r) {
        assembly {
            r := add(sload(slotOne.slot), sload(slotTwo.slot))
        }
    }

    /* ------------------------------------ 3 · revert strings vs errors:
       lives in Guards.sol — the honest comparison is between two deployed
       contracts, because the string's main cost is deploy-time bytecode. */

    /* -------------------------------------- 4 · checked vs unchecked math */
    function sumChecked(uint256 n) external pure returns (uint256 s) {
        for (uint256 i = 0; i < n; i++) {
            s += i;
        }
    }

    function sumUnchecked(uint256 n) external pure returns (uint256 s) {
        for (uint256 i = 0; i < n; ) {
            unchecked {
                s += i;
                ++i;
            }
        }
    }

    /* ------------------------------------- 5 · calldata vs memory arrays */
    function sumCalldata(uint256[] calldata xs) external pure returns (uint256 s) {
        for (uint256 i = 0; i < xs.length; i++) {
            s += xs[i];
        }
    }

    function sumMemory(uint256[] memory xs) external pure returns (uint256 s) {
        for (uint256 i = 0; i < xs.length; i++) {
            s += xs[i];
        }
    }

    /* -------------------------------------------- 6 · event payload size */
    event Slim(address indexed actor, uint256 indexed id);
    event Fat(address actor, uint256 id, string note, uint256[] payload);

    function emitSlim(uint256 id) external {
        emit Slim(msg.sender, id);
    }

    function emitFat(uint256 id) external {
        uint256[] memory payload = new uint256[](8);
        for (uint256 i = 0; i < 8; i++) payload[i] = id + i;
        emit Fat(msg.sender, id, "a human-readable note that seemed harmless in review", payload);
    }

    /* --------------------------------------- 7 · memory expansion curve */
    function touchMemory(uint256 offset) external pure returns (bytes32 v) {
        assembly {
            v := mload(offset)
        }
    }

    /* -------------------------------------- 8 · immutable vs storage read */
    uint256 public immutable configImmutable;
    uint256 public configStorage;

    constructor(uint256 config) {
        configImmutable = config;
        configStorage = config;
    }

    function readConfigImmutable() external view returns (uint256) {
        return configImmutable * 3;
    }

    function readConfigStorage() external view returns (uint256) {
        return configStorage * 3;
    }
}
