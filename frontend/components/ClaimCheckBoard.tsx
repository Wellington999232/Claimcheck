"use client";

import { useState } from "react";
import { Loader2, Plus, Scale, Gavel, CheckCircle2, FileCheck2, Handshake } from "lucide-react";
import { useAgreements, useClaimCheckAction, getClaimCheckAddress } from "@/lib/hooks/useClaimCheck";
import { useWallet } from "@/lib/genlayer/wallet";
import type { Agreement, AgreementStatus, Outcome } from "@/lib/contracts/claimcheckTypes";
import { AddressDisplay } from "./AddressDisplay";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

const STATUS_LABEL: Record<AgreementStatus, string> = {
  CREATED: "Waiting for worker",
  ACCEPTED: "In progress",
  SUBMITTED: "Awaiting client review",
  COMPLETED: "Completed",
  DISPUTED: "In dispute",
  RESOLVED: "Resolved by validators",
};

const OUTCOME_LABEL: Record<Outcome, string> = {
  APPROVE_WORKER: "Ruled for the worker",
  REFUND_CLIENT: "Ruled for the client (refund)",
  SPLIT_PAYMENT: "Payment split",
  INCONCLUSIVE: "Inconclusive, can be retried",
};

const textareaClass =
  "w-full min-h-[84px] rounded-md border border-input bg-input/30 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";

function sameAddress(a?: string | null, b?: string | null) {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase();
}

function isHttpUrl(value: string) {
  return /^https?:\/\/\S+$/i.test(value.trim());
}

/* ------------------------------------------------------------------ dialogs */

function CreateAgreementDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { runAsync, isPending } = useClaimCheckAction();
  const [form, setForm] = useState({
    worker: "",
    title: "",
    brief: "",
    criteria: "",
    deadline: "",
    amount: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!/^0x[0-9a-fA-F]{40}$/.test(form.worker.trim())) next.worker = "Enter the worker's wallet address (0x…)";
    if (!form.title.trim()) next.title = "Title is required";
    if (!form.criteria.trim()) next.criteria = "Acceptance criteria are required";
    const amount = Number(form.amount);
    if (!Number.isInteger(amount) || amount <= 0) next.amount = "Enter a whole number above zero";
    setErrors(next);
    if (Object.keys(next).length) return;

    try {
      await runAsync({
        type: "create",
        data: {
          worker: form.worker.trim(),
          title: form.title.trim(),
          brief: form.brief.trim(),
          criteria: form.criteria.trim(),
          deadline: form.deadline,
          amount,
        },
      });
      setForm({ worker: "", title: "", brief: "", criteria: "", deadline: "", amount: "" });
      onOpenChange(false);
    } catch {
      /* the hook already showed an error toast */
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !isPending && onOpenChange(o)}>
      <DialogContent className="brand-card border-2 sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">New agreement</DialogTitle>
          <DialogDescription>
            Write down what the worker must deliver. If you later dispute the work, the validators judge it against
            these criteria.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 mt-2">
          <Field label="Worker wallet address" error={errors.worker}>
            <Input value={form.worker} onChange={set("worker")} placeholder="0x…" disabled={isPending} />
          </Field>
          <Field label="Title" error={errors.title}>
            <Input value={form.title} onChange={set("title")} placeholder="Landing page design" disabled={isPending} />
          </Field>
          <Field label="Brief (optional)">
            <textarea className={textareaClass} value={form.brief} onChange={set("brief")} disabled={isPending} />
          </Field>
          <Field label="Acceptance criteria" error={errors.criteria}>
            <textarea
              className={textareaClass}
              value={form.criteria}
              onChange={set("criteria")}
              placeholder="All 3 pages delivered, responsive on mobile"
              disabled={isPending}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Deadline">
              <Input type="date" value={form.deadline} onChange={set("deadline")} disabled={isPending} />
            </Field>
            <Field label="Amount (recorded only)" error={errors.amount}>
              <Input inputMode="numeric" value={form.amount} onChange={set("amount")} placeholder="100" disabled={isPending} />
            </Field>
          </div>
          <Button type="submit" variant="gradient" className="w-full" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Creating…
              </>
            ) : (
              "Create agreement"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

type ActionDialogKind = "submit" | "dispute";

function ActionDialog({
  kind,
  agreement,
  onClose,
}: {
  kind: ActionDialogKind | null;
  agreement: Agreement;
  onClose: () => void;
}) {
  const { runAsync, isPending } = useClaimCheckAction();
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  const isSubmit = kind === "submit";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return setError(isSubmit ? "Describe what you delivered" : "Explain what is wrong");
    if (url.trim() && !isHttpUrl(url)) return setError("The link must start with http:// or https://");
    setError("");
    try {
      await runAsync(
        isSubmit
          ? { type: "submit", id: agreement.id, summary: text.trim(), url: url.trim() }
          : { type: "dispute", id: agreement.id, reason: text.trim(), evidenceUrl: url.trim() }
      );
      setText("");
      setUrl("");
      onClose();
    } catch {
      /* toast already shown */
    }
  };

  return (
    <Dialog open={kind !== null} onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent className="brand-card border-2 sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">{isSubmit ? "Submit your work" : "Open a dispute"}</DialogTitle>
          <DialogDescription>
            {isSubmit
              ? "Give a short summary and a public link to the work. Validators can read public pages only."
              : "Say what does not meet the criteria and link to public evidence. The validators will read both pages."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4 mt-2">
          <Field label={isSubmit ? "Summary of delivery" : "Reason for dispute"}>
            <textarea className={textareaClass} value={text} onChange={(e) => setText(e.target.value)} disabled={isPending} />
          </Field>
          <Field label={isSubmit ? "Link to the work" : "Link to evidence"} error={error}>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" disabled={isPending} />
          </Field>
          <Button type="submit" variant="gradient" className="w-full" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Sending…
              </>
            ) : isSubmit ? (
              "Submit work"
            ) : (
              "Open dispute"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------------------------------------------- card */

function AgreementCard({ agreement }: { agreement: Agreement }) {
  const { address } = useWallet();
  const { run, isPending, pendingId, pendingType } = useClaimCheckAction();
  const [dialog, setDialog] = useState<ActionDialogKind | null>(null);

  const isClient = sameAddress(address, agreement.client);
  const isWorker = sameAddress(address, agreement.worker);
  const busy = isPending && pendingId === agreement.id;

  const { status } = agreement;
  const done = status === "COMPLETED" || status === "RESOLVED";

  return (
    <article className="brand-card p-5 space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">
            #{agreement.id} · {agreement.title}
          </h3>
          <p className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              Client: <AddressDisplay address={agreement.client} />
              {isClient && " (you)"}
            </span>
            <span>
              Worker: <AddressDisplay address={agreement.worker} />
              {isWorker && " (you)"}
            </span>
          </p>
        </div>
        <Badge variant={done ? "default" : "secondary"}>{STATUS_LABEL[status]}</Badge>
      </header>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <Detail label="Acceptance criteria" value={agreement.criteria} />
        {agreement.brief && <Detail label="Brief" value={agreement.brief} />}
        <Detail label="Deadline" value={agreement.deadline || "None set"} />
        <Detail label="Amount (recorded only)" value={agreement.amount} />
        {agreement.submission && (
          <Detail label="Delivered" value={agreement.submission} link={agreement.sub_url} />
        )}
        {agreement.dispute && <Detail label="Dispute" value={agreement.dispute} link={agreement.evidence_url} />}
      </dl>

      {agreement.resolution && (
        <div className="rounded-md border border-accent/40 bg-accent/10 p-3 text-sm space-y-1">
          <div className="flex items-center gap-2 font-semibold">
            <Scale className="w-4 h-4 text-accent" />
            {OUTCOME_LABEL[agreement.resolution]}
            {agreement.confidence && (
              <span className="text-xs font-normal text-muted-foreground">({agreement.confidence.toLowerCase()} confidence)</span>
            )}
          </div>
          <p className="text-muted-foreground">{agreement.reason_code}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {status === "CREATED" && isWorker && (
          <Button size="sm" variant="gradient" disabled={busy} onClick={() => run({ type: "accept", id: agreement.id })}>
            {busy ? <Loader2 className="animate-spin" /> : <Handshake />} Accept agreement
          </Button>
        )}
        {status === "ACCEPTED" && isWorker && (
          <Button size="sm" variant="gradient" onClick={() => setDialog("submit")}>
            <FileCheck2 /> Submit work
          </Button>
        )}
        {status === "SUBMITTED" && isClient && (
          <>
            <Button size="sm" variant="gradient" disabled={busy} onClick={() => run({ type: "approve", id: agreement.id })}>
              {busy && pendingType === "approve" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Approve work
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setDialog("dispute")}>
              <Gavel /> Open dispute
            </Button>
          </>
        )}
        {status === "DISPUTED" && (isClient || isWorker) && (
          <Button size="sm" variant="gradient" disabled={busy} onClick={() => run({ type: "resolve", id: agreement.id })}>
            {busy ? (
              <>
                <Loader2 className="animate-spin" /> Validators are deliberating (can take a minute)…
              </>
            ) : (
              <>
                <Scale /> {agreement.resolution === "INCONCLUSIVE" ? "Ask validators again" : "Ask validators to rule"}
              </>
            )}
          </Button>
        )}
        {!isClient && !isWorker && !done && (
          <p className="text-xs text-muted-foreground">Only the client and worker can act on this agreement.</p>
        )}
      </div>

      <ActionDialog kind={dialog} agreement={agreement} onClose={() => setDialog(null)} />
    </article>
  );
}

function Detail({ label, value, link }: { label: string; value: string; link?: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">
        {value}
        {link && isHttpUrl(link) && (
          <>
            {" "}
            <a href={link} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
              open link
            </a>
          </>
        )}
      </dd>
    </div>
  );
}

/* -------------------------------------------------------------------- board */

export function ClaimCheckBoard() {
  const { isConnected } = useWallet();
  const { data: agreements, isLoading, error } = useAgreements();
  const [creating, setCreating] = useState(false);

  if (!getClaimCheckAddress()) {
    return (
      <div className="brand-card p-6 space-y-2">
        <h2 className="text-xl font-bold">Contract address not set</h2>
        <p className="text-sm text-muted-foreground">
          Deploy <code>contracts/claimcheck.py</code>, then put its address (it starts with <code>0x</code>) in{" "}
          <code>frontend/.env</code> as <code>NEXT_PUBLIC_CLAIMCHECK_ADDRESS</code> and restart the dev server.
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Agreements</h2>
        <Button variant="gradient" disabled={!isConnected} onClick={() => setCreating(true)}>
          <Plus /> New agreement
        </Button>
      </div>
      {!isConnected && <p className="text-sm text-muted-foreground">Connect your wallet to create or act on agreements.</p>}

      {isLoading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading from the blockchain…
        </p>
      )}
      {error && <p className="text-sm text-destructive">Could not load agreements: {error.message}</p>}
      {agreements && agreements.length === 0 && !isLoading && (
        <p className="text-sm text-muted-foreground">No agreements yet. Create the first one.</p>
      )}

      <div className="space-y-4">
        {agreements?.map((a) => (
          <AgreementCard key={a.id} agreement={a} />
        ))}
      </div>

      <CreateAgreementDialog open={creating} onOpenChange={setCreating} />
    </section>
  );
}
