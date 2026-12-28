"use client";

import Link from "next/link";
import { AccountPanel } from "@/components/AccountPanel";
import { ClaimCheckBoard } from "@/components/ClaimCheckBoard";
import { Logo } from "@/components/Logo";

export default function ClaimCheckPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size="md" className="hidden md:flex" />
            <span className="text-lg md:text-xl font-bold">ClaimCheck</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/" className="text-sm text-muted-foreground hover:text-accent transition-colors">
              Football demo
            </Link>
            <AccountPanel />
          </div>
        </div>
      </header>

      <main className="flex-grow pt-24 pb-12 px-4 md:px-6">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="text-center space-y-3 animate-fade-in">
            <h1 className="text-4xl md:text-5xl font-bold">Freelance disputes, settled by validators</h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              A client and a worker agree on what counts as done. If they disagree, GenLayer validators each read the
              delivered work and the evidence, and only accept a verdict they independently reproduce.
            </p>
          </div>

          <ClaimCheckBoard />

          <div className="brand-card p-6 grid gap-6 md:grid-cols-4 text-sm">
            {[
              ["1. Agree", "The client writes the brief and acceptance criteria and names the worker."],
              ["2. Deliver", "The worker accepts, then submits a summary and a public link."],
              ["3. Review", "The client approves, or opens a dispute with a reason and evidence link."],
              ["4. Rule", "Validators read both pages, an LLM judges them, and consensus fixes the verdict."],
            ].map(([title, text]) => (
              <div key={title} className="space-y-1">
                <div className="text-accent font-bold">{title}</div>
                <p className="text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-center text-muted-foreground">
            This contract records agreements and verdicts only; it does not hold or move funds. Test network only.
          </p>
        </div>
      </main>
    </div>
  );
}
