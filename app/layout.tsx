import type {Metadata} from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gas Lab — what a transaction costs right now, and why",
  description:
    "Live transaction costs on Ethereum, Base and Arbitrum from live gas and the live ETH price — plus every gas belief measured in a real in-browser EVM, each with a verdict and a dollar figure at the conditions you choose."
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
