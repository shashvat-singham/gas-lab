/**
 * A throwaway Ethereum inside the page.
 *
 * No testnet, no wallet, no deployed address: the compiled `GasLab` runtime —
 * the exact artifact `forge build` produced — is loaded into an in-process
 * EVM and every experiment is played against it. The gas numbers the page
 * shows are `executionGasUsed` as charged by the interpreter, opcode by
 * opcode, under mainnet rules.
 *
 * One property matters for fairness: each `call()` here is its own
 * transaction context, so EIP-2929 warmth never leaks from one measurement
 * into the next — every paired comparison starts equally cold.
 */
import {createEVM, type EVM} from "@ethereumjs/evm";
import {createAddressFromString, hexToBytes, bytesToHex, type Address} from "@ethereumjs/util";
import {encodeDeployData, encodeFunctionData, decodeFunctionResult, type Abi} from "viem";
import artifacts from "../artifacts/index.json";

const GAS_LIMIT = 30_000_000n;

export type Artifact = {abi: Abi; bytecode: `0x${string}`};
const {GasLab, GuardWithString, GuardWithError} = artifacts as unknown as Record<
  "GasLab" | "GuardWithString" | "GuardWithError",
  Artifact
>;
export const GUARDS = {withString: GuardWithString, withError: GuardWithError};

const CALLER = createAddressFromString("0x" + "c0ffee".padStart(40, "0"));

export type LabInstance = {
  evm: EVM;
  address: Address;
  abi: Abi;
  deployGas: bigint;
  runtimeBytes: number;
};

/** Deploy any compiled artifact into a running EVM and report deploy cost. */
export async function deploy(evm: EVM, artifact: Artifact, args: unknown[] = []): Promise<LabInstance> {
  const data = encodeDeployData({abi: artifact.abi, bytecode: artifact.bytecode, args});
  const result = await evm.runCall({
    caller: CALLER,
    data: hexToBytes(data),
    gasLimit: GAS_LIMIT,
    value: 0n
  });
  if (result.execResult.exceptionError || !result.createdAddress) {
    throw new Error(`deployment reverted: ${result.execResult.exceptionError?.error ?? "no address"}`);
  }
  return {
    evm,
    address: result.createdAddress,
    abi: artifact.abi,
    deployGas: result.execResult.executionGasUsed,
    runtimeBytes: result.execResult.returnValue.length
  };
}

export async function deployLab(): Promise<LabInstance> {
  return deploy(await createEVM(), GasLab, [42n]);
}

export type CallResult = {
  gas: bigint;
  reverted: boolean;
  decode: <T>() => T;
};

/** One fresh-transaction call; gas is what the interpreter charged. */
export async function call(lab: LabInstance, fn: string, args: unknown[] = []): Promise<CallResult> {
  // Bare runCall never resets the EIP-2929 journal, so warmth from the
  // constructor (and from previous measurements) would leak in and every
  // SLOAD would be billed warm — measured gap between cold and warm reads: 1
  // gas instead of 2000. Cleaning the journal gives each measurement the
  // fresh-transaction semantics a real transaction has.
  (lab.evm as unknown as {journal: {cleanJournal: () => void}}).journal.cleanJournal();
  const data = encodeFunctionData({abi: lab.abi, functionName: fn, args});
  const result = await lab.evm.runCall({
    caller: CALLER,
    to: lab.address,
    data: hexToBytes(data),
    gasLimit: GAS_LIMIT,
    value: 0n
  });
  const returned = bytesToHex(result.execResult.returnValue);
  return {
    gas: result.execResult.executionGasUsed,
    reverted: !!result.execResult.exceptionError,
    decode: <T>() => decodeFunctionResult({abi: lab.abi, functionName: fn, data: returned}) as T
  };
}
