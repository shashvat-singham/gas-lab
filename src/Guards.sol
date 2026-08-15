// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Two whole contracts for one experiment, because the honest cost of a revert
/// string is mostly not at revert time — it is the string sitting in the
/// deployed bytecode, paid for at 200 gas per byte whether or not the revert
/// ever fires. Identical guards, one decision apart.
contract GuardWithString {
    function check(uint256 x) external pure returns (uint256) {
        require(x >= 10, "Guard: the provided input value must be at least ten");
        return x;
    }
}

contract GuardWithError {
    error TooSmall(uint256 got, uint256 min);

    function check(uint256 x) external pure returns (uint256) {
        if (x < 10) revert TooSmall(x, 10);
        return x;
    }
}
