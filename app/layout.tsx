import type {Metadata} from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GasPilot — know what a transaction costs before you send it",
  description:
    "Pick a transaction and see what it costs right now on Ethereum, Base and Arbitrum — live gas × live ETH price, with a cheapest-chain recommendation. Under the hood: eight gas beliefs measured in a real in-browser EVM on forge-built bytecode."
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
