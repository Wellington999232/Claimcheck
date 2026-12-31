/**
 * Types for the ClaimCheck (AI-arbitrated freelance dispute) contract.
 */

export type AgreementStatus =
  | "CREATED"
  | "ACCEPTED"
  | "SUBMITTED"
  | "COMPLETED"
  | "DISPUTED"
  | "RESOLVED";

export type Outcome =
  | "APPROVE_WORKER"
  | "REFUND_CLIENT"
  | "SPLIT_PAYMENT"
  | "INCONCLUSIVE";

export interface Agreement {
  id: string;
  client: string;
  worker: string;
  title: string;
  brief: string;
  criteria: string;
  deadline: string;
  amount: string;
  status: AgreementStatus;
  submission: string;
  sub_url: string;
  dispute: string;
  evidence_url: string;
  resolution: Outcome | "";
  reason_code: string;
  confidence: "HIGH" | "MEDIUM" | "LOW" | "";
}

export interface NewAgreement {
  worker: string;
  title: string;
  brief: string;
  criteria: string;
  deadline: string;
  amount: number;
}

export type ClaimCheckAction =
  | { type: "create"; data: NewAgreement }
  | { type: "accept"; id: string }
  | { type: "submit"; id: string; summary: string; url: string }
  | { type: "approve"; id: string }
  | { type: "dispute"; id: string; reason: string; evidenceUrl: string }
  | { type: "resolve"; id: string };
