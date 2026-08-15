import type {Metadata} from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gas Lab — eight beliefs about EVM gas, measured instead of quoted",
  description:
    "Paired Solidity implementations run in an in-browser EVM and charged real gas: storage packing, cold vs warm access, custom errors, unchecked math, calldata vs memory, event size, immutables, and the quadratic price of memory — each with a verdict and a dollar figure at your gas price."
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
