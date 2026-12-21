import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { NeuralFlowBackground } from "@/components/visuals/neural-flow-background";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hardline — Discover weaknesses. Validate safeguards. Build trustworthy MCP servers.",
  description:
    "Defensive security validation, static metadata & JSON schema auditing, and Fireworks AI remediation workbench for Model Context Protocol (MCP) servers.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="relative min-h-screen bg-background text-text-primary antialiased">
        <NeuralFlowBackground />
        <div className="relative z-10">
          <Providers>{children}</Providers>
        </div>
      </body>
    </html>
  );
}
