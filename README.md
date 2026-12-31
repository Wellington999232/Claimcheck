# ClaimCheck

**AI-arbitrated freelance disputes on GenLayer.**

A client and a freelancer agree, in writing and on-chain, what counts as "done". If the client is not satisfied, a panel of GenLayer validators settles the dispute: each validator independently reads the delivered work and the client's evidence, asks an LLM for a verdict, and the network only accepts a verdict that the validators reproduce on their own.

> Test network only. The contract records agreements, evidence and verdicts. It does **not** hold or transfer funds; `amount` is informational.

| | |
|---|---|
| Live demo | _add your deployed frontend URL here_ |
| Contract (GenLayer Studio network) | `0x6bE331f06dcD7b5F5A5f20CBA150A34bdCF62552` |
![ClaimCheck showing a validator verdict](docs/screenshot.png)

## How it works

```
CREATED ──accept──▶ ACCEPTED ──submit──▶ SUBMITTED ──approve──▶ COMPLETED
                                              │
                                           dispute
                                              ▼
                                          DISPUTED ──resolve──▶ RESOLVED
                                              ▲                    │
                                              └── INCONCLUSIVE ◀───┘ (can be retried)
```

1. **Agree.** The client creates an agreement: worker address, title, brief, acceptance criteria, deadline.
2. **Deliver.** The worker accepts, then submits a summary and a public link to the work.
3. **Review.** The client approves, or opens a dispute with a reason and an evidence link.
4. **Rule.** Either party asks the validators to resolve. The verdict is one of `APPROVE_WORKER`, `REFUND_CLIENT`, `SPLIT_PAYMENT` or `INCONCLUSIVE`, stored with a confidence level and a one-sentence reason.

### Design decisions

- **Validators re-do the work.** The leader fetches both pages and asks the LLM. Every validator repeats that whole process and accepts the leader's result only if it reaches the *same outcome* (wording and confidence may differ). A validator that merely checked the answer "looked valid" would add no security.
- **The AI reads the evidence.** Both URLs are fetched inside the non-deterministic block, so every validator sees the pages itself. Page content is passed to the model as untrusted data, fenced in a data block, with an instruction to ignore any commands found inside it.
- **Bad AI output never reaches storage.** The verdict is parsed and normalised; an unknown outcome, an unknown confidence or an empty reason aborts the transaction.
- **`INCONCLUSIVE` is not final.** If a page was down or the evidence was thin, the dispute stays open so either party can ask again.
- **Strict roles.** Only the named worker can accept or submit, only the client can approve or dispute, only the two parties can trigger a ruling. Addresses are normalised so a capitalisation difference cannot lock someone out.

### Known limits

- No escrow: nothing is locked or paid out by the contract. (The small network fee in test GEN is separate and paid by whoever sends each action.)
- The deadline is stored as text and not enforced.
- The model can only read **public** web pages.
- One dispute round per agreement; there is no appeal.

## Project layout

```
contracts/claimcheck.py            ClaimCheck intelligent contract (Python)
tests/direct/test_claimcheck.py    30 tests, run without GenLayer Studio
frontend/app/page.tsx              ClaimCheck home page (Next.js, TypeScript)
frontend/components/ClaimCheck*.tsx    agreements board and wallet button
frontend/lib/contracts/ClaimCheck.ts   GenLayerJS wrapper around the contract
frontend/lib/hooks/useClaimCheck.ts    React Query hooks
deploy/deployScript.ts             template's deploy script (not used; see "Deploy" below)
contracts/football_bets.py         GenLayer's sample football-betting contract (unmodified template code)
frontend/app/football/             GenLayer's sample football demo UI (unmodified template code, not linked from the app)
```

## Run the tests (no Studio needed)

The tests mock the web and the LLM, so they run in under a second.

```bash
python -m venv venv && source venv/bin/activate
pip install -r requirements-test.txt
genvm-lint check contracts/claimcheck.py
pytest tests/direct/test_claimcheck.py -v
```

They cover the full lifecycle, access control, input validation, malformed or hostile model output, prompt-injection containment, and the validator accepting or rejecting a leader's verdict.

## Deploy and run it yourself

You need Node.js 18+, the [GenLayer CLI](https://docs.genlayer.com) (`npm install -g genlayer`), and MetaMask.

1. **Install**
   ```bash
   npm install
   ```
2. **Pick the network** and create an account (you will be asked to set a password):
   ```bash
   genlayer network set studionet
   genlayer account create --name myaccount
   ```
3. **Deploy ClaimCheck** straight from the contract file:
   ```bash
   genlayer deploy --contract contracts/claimcheck.py
   ```
   Copy the `Contract Address` it prints. (The template's `deploy/deployScript.ts` is not needed; some CLI versions cannot resolve `genlayer-js` when they run it.)
4. **Fund your wallets with test GEN.** The network charges a small consensus fee on every action, paid by the account that sends it, so each MetaMask account you will use needs a little test GEN. If your CLI account has a balance (`genlayer account show`), send some across (amounts need the `gen` suffix):
   ```bash
   genlayer account send 0xYourMetaMaskAddress 0.03gen
   ```
5. **Configure the frontend**
   ```bash
   cp frontend/.env.example frontend/.env
   ```
   Set `NEXT_PUBLIC_CLAIMCHECK_ADDRESS` in `frontend/.env` to the address from step 3 (it must start with `0x`).
6. **Start it**
   ```bash
   npm run dev
   ```
   Open <http://localhost:3000>, connect MetaMask (the app adds the GenLayer Studio network for you), and create an agreement.

To try the whole flow alone, use two MetaMask accounts: one as client, one as worker, and switch accounts between steps.

## Tech

Python intelligent contract on GenLayer, GenLayerJS 2.x (fee estimation and browser-wallet signing), Next.js, React, TypeScript, Tailwind CSS, TanStack Query, `genlayer-test` direct-mode tests, `genvm-lint`.

## Notes for anyone starting from the GenLayer template

The template pins an old GenLayerJS (0.18). That version sends transactions in a format the current hosted Studio network no longer accepts, and it does not attach the network fee. This project uses GenLayerJS **2.x**, with a read-only client for queries and a separate wallet client for signing, and it estimates fees before every write.

## Credits and licence

This repository started from GenLayer's [project boilerplate](https://github.com/genlayerlabs/genlayer-project-boilerplate) (MIT, Copyright (c) 2024 YeagerAI). The wallet connection, UI components, deploy script and the football-betting demo contract come from that template. The ClaimCheck contract, its tests, the ClaimCheck frontend page and the related contract wrapper and hooks are original work added on top. See [LICENSE](LICENSE).
