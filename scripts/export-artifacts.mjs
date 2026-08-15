// Lifts the compiled ABI and bytecode out of Foundry's out/ into one JSON the
// web app imports. The browser runs this bytecode for real: what the page
// measures is what `forge build` produced, not a retelling.
import {readFileSync, writeFileSync, mkdirSync} from "node:fs";

const pick = (file, name) => {
  const raw = JSON.parse(readFileSync(`out/${file}/${name}.json`, "utf8"));
  return {abi: raw.abi, bytecode: raw.bytecode.object};
};

mkdirSync("artifacts", {recursive: true});
const out = {
  GasLab: pick("GasLab.sol", "GasLab"),
  GuardWithString: pick("Guards.sol", "GuardWithString"),
  GuardWithError: pick("Guards.sol", "GuardWithError")
};
writeFileSync("artifacts/index.json", JSON.stringify(out, null, 2));
console.log(
  Object.entries(out)
    .map(([k, v]) => `${k}: ${(v.bytecode.length / 2 - 1).toLocaleString()} bytes of creation bytecode`)
    .join("\n")
);
