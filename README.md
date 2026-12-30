# Kinvolt

Live site: https://kinvolt.vercel.app


Kinvolt is a design for shared solar installations for shared buildings,
financed collectively on Meteora DBC. Anyone can fund the roof; only
verified households can spend the power.

The funding, multisig and registry work in this repository is a
**Solana devnet demonstration** using test assets; no real electricity
is delivered and power credits are simulated allocations. A Kinvolt
token has also been launched on Solana mainnet (below) as the Shipmas
mainnet launch. Token ownership does not confer electricity rights,
installation ownership, repayment, or financial returns.

## Mainnet launch (Solana mainnet, 30 Dec 2026)

- Token: Kinvolt (KINV), supply 1,000,000,000, 6 decimals
- Contract address (mint): `BFDAfVuLraBzN4zMSbpMuZ1E5R4Ey5b8ecPy1sZw7YE8`
- DBC pool: `FnGRyjSHM4fdgTbECTsAdeRpuw4K2pzj8ZXeLwRa6caY`
- DBC config: `GUAMWSkjWsZ1YPsQTM47HPqdYk2WsjX5EHfLwCaEgCM2`
- Fee claimer / leftover receiver: `d1dfyseiCsk1xw8TVagMVG9jEeAU6xkdGhS6wRcrEmg`

**Fee claimer custody disclosure (pending confirmation).** The fee
claimer above is a **single wallet, not a multisig**. If this pool
graduates, whoever controls that wallet receives the 90% migration
fee, about **9.4 SOL** at the 10.485239993 SOL threshold. Who holds
that wallet, and Haidee's access to it, is **confirmation pending**
with the launch operator; this README will be updated once custody is
confirmed in writing. The fee claimer cannot be changed on the
existing config. Before any real installation funds are accepted, a
new campaign must use a 2-of-3 multisig fee claimer with independent
signers, evidence approval before installer payment, and a written
custody record. Do not treat the current single wallet setup as safe
for public installation money.
- Curve: initial market cap 11 SOL, migration market cap 12 SOL,
  migration threshold 10.485239993 SOL, migration fee 90% (creator 0%),
  base trading fee 0.25%, dynamic fee off, DAMM v2 migration,
  partner permanent-locked LP 100%
- Config transaction: https://explorer.solana.com/tx/57Qgb32tusDMWWEraWYDFWAXH29UX7VUrfZQ9Soe4VoENmJtc4r7Zz2JkpNdmuXk4T7P95oGbpHk9NFmeUfyWiQ1
- Pool transaction: https://explorer.solana.com/tx/5hbzbpP4br1Bo5it8VXxNT2E8yVpG2CLEy1u6nf5X51vFDcZeV1CSzPCnFZaQphxMfRcgVvmmtrFiKQ4pXbGLVqK
- Token explorer: https://explorer.solana.com/address/BFDAfVuLraBzN4zMSbpMuZ1E5R4Ey5b8ecPy1sZw7YE8
- Metadata (logo + description): `token-metadata.json` in this repo.
  The token metadata URI points at that file on the GitHub `main`
  branch, so editing or removing it would change or break how the
  token listing displays. The file stays in place; any future change
  to it is a public, reviewable commit.
- Launched with `src/mainnet-launch.mjs` using
  `@meteora-ag/dynamic-bonding-curve-sdk` + `@solana/kit` (no keys in repo;
  wallet/seed files are gitignored). It simulates before sending and
  verifies config fields on-chain before creating the pool.

Warnings that apply on mainnet exactly as on devnet: if a campaign
expires below target there is **no automatic refund**; selling back is
a market exit, not a refund, and post-graduation liquidity is thin by
design (90% of the threshold is allocated to installation funding), so
selling can move the price against the seller. No liquidity, repayment
or returns are promised.

## Demo video

Demo video (42s, captioned): attached to the Day 5 X post / to be added.

## What has been proven — two separate recorded tests

These were **separate campaigns**, not one continuous end-to-end run:

1. **Funding rehearsal** (`RESULTS2.md`): ten household wallets and two
   external supporters reached a 1.00544118 SOL threshold on a +1% curve,
   after a partial sell-back, and the campaign graduated to DAMM v2. The
   0.904897 SOL installer allocation (90% of the threshold) was withdrawn
   and paid through a **single stand-in fee-claimer wallet**, not a
   multisig.
2. **Multisig campaign** (`RESULTS3.md`): a separate smaller campaign
   with a 0.20108823 SOL threshold graduated, and 0.180979407 SOL (90% of
   that threshold) was paid to the installer through a real Squads
   two-of-three multisig. Execution with one approval was proven to fail. Note: `multisig.log`
is a **resumed run** after that payment had already executed in the
prior run, which is why it shows the installer receiving 0 in the
resumed execution step; the actual payment transaction is
`4GF9ghXPPM4z59nkPioiK13XTtDcet4JuAPdUViDYTm18SAhgmncir4EPrYPNuaWZUn35aU86EGrWvbTAh8uRaxM`
(devnet, see `RESULTS3.md`). Checked on chain: that transaction moved
**0.180979407 SOL** to the installer wallet
`asauhZ6TXVLtPVgnHwBunjN2j5sKuNQ5rHXhcScGQHm`, which is 90% of the
0.20108823 SOL threshold. Reading the records: `state3.json` shows the
installer receiving 0 in the resumed step because the payment had
already executed before the resume; some Explorer links in the records
are labelled `resumed-existing` because they point at transactions from
the earlier run, and the clean threshold re-proof transaction is
described as index 2 in the notes while being the third vault
transaction overall. The recorded JSON files are evidence and are not
edited to tidy these labels; this note is the explanation.

The multisig members in that campaign were **demo wallets controlled by
one operator**, not three independently controlled household
representatives. The creator also supplied the majority of that smaller
campaign's raise through the final top-up to the threshold. The Squads
threshold was genuinely enforced, but signer independence and compound
governance legitimacy were not demonstrated.

The household registry (`src/registry.mjs`) is an off-chain module:
signature checks, single-use nonces, signed redemption expiry (five
minute window, enforced in the module) and simulated balances are
enforced in that module, not by an on-chain program. The redemption
log is capped so rejected requests cannot grow it without limit;
replay protection is kept separately from the log. A hash of a registry snapshot
and a redemption receipt are anchored on-chain via Memo transactions;
live balances and redemption enforcement remain off-chain.

Evidence submitted, evidence reviewed, and payment authorised are
separate records. Evidence submission and review are not yet implemented;
the website checklist and approval clicks are simulations. The
multi-signature structure enforces the approval threshold; it does not
by itself verify that installation work was completed.

An earlier scaled-down spike is documented in `RESULTS.md`.

## Household credit allocation

Power credits are allocated by verified-household eligibility, not by
contribution size. Each verified household receives an equal base
allocation from the available kWh pool for the allocation period
(`src/allocation.mjs`): in the demonstration, a simulated 500 kWh pool
divided among ten verified households gives 50 kWh each. Contributing
more does not buy more credits.

External supporters receive the campaign token distributed through the
funding campaign and a public contribution record. They do **not**
receive electricity rights or household power credits for contributing.
A supporter who is also a verified household is eligible because of that
separate household status, not because of the size of their contribution.

## Production rules and honest warnings

These rules are stated here and on the demonstration screens so nobody
contributes under a false impression. They are design rules for a real
deployment; the devnet demonstration does not enforce all of them yet.

- **Household verification rule.** A wallet alone is never enough. Before
  a household can hold or spend power credits, a designated verifier for
  the building (for example the building manager or a named residents'
  representative) must confirm the household actually lives there and bind
  that household to its wallet. Credits are removed or reassigned when a
  household moves out, under a leaving rule agreed before launch. This
  verification process is not yet implemented; demo households are
  labelled simulated.
- **Independent signers.** In production the multisig signers must be
  independent people who do not share keys or devices, so no single
  operator can reach the approval threshold alone. In this demonstration
  all signers were demo wallets controlled by one operator — disclosed,
  not hidden — so threshold enforcement was proven, signer independence
  was not.
- **Failed campaign: expiry, no automatic refund.** If a campaign target
  is not reached by its expiry, there is **no automatic refund**. The DBC
  pool cannot force refunds or stop direct trading. Contributors who want
  out must sell back into the pool themselves (see below), extend the
  campaign by an agreed vote, or accept the position. This must be shown
  on the Fund screen before anyone contributes.
- **Thin pool and sell-back warning.** Selling back before graduation is
  a market exit, not a refund: the price received depends on the pool at
  that moment and can be less than was paid. After graduation the pool is
  deliberately thin (90% of the threshold funds the installation), so
  selling can move the price against the seller. Check the price impact
  before selling; no post-graduation liquidity is promised.
- **Still unchecked before real use:** roof ownership and permission,
  metering, maintenance, residents moving out, and legal/electricity
  status. A **maintenance fund** is the named next step — panels need
  care, cleaning, repairs and eventual replacement long after
  installation day, and that cost must be funded explicitly rather than
  assumed away.

## Campaign record

`campaign-record.json` links every recorded proof (funding rehearsal,
multisig campaign, registry anchor/receipt) with separate-test labels;
the website Campaign record section renders the same trail. The registry
module optionally persists state to a JSON file (atomic write) so balances
and nonce replay protection survive restarts; authoritative on-chain
enforcement remains future work. CI runs unit tests only
(`.github/workflows/test.yml`); transaction scripts never run in CI.

## Interface

The React and TypeScript app in `app-react/` is the live site at
https://kinvolt.vercel.app (landing page plus Fund, Verify, Spend power,
States and Proof screens). The mainnet token is live; the interactive
demonstration runs on Solana devnet with test assets and simulated power
credits, labelled separate from mainnet. `app/index.html` is the earlier
single-file demonstration page. `app/screen1-mockup.html`,
`app/screen2-mockup.html` and `app/screen3-mockup.html` are the
individual screen mockups. Superseded duplicates are kept in `archive/` (mockup.html, logo-options.html); the three screen mockups remain in `app/` as current samples.

Interactions on the website simulate or replay recorded figures; they do
not submit transactions. Recorded on-chain transactions are linked from
the page.

Photographs are real stock photographs from Pexels, used under the
Pexels licence (free to use; attribution not required): rooftop solar
panels, an installer fitting panels, and an apartment building with lit
windows in the evening. Source files are in `app/assets/`; copies are
embedded in the HTML for single-file preview.

## Run

Run the transaction scripts **in this order** — each step creates wallet
files the next step reuses:

1. `src/spike.mjs` — scaled spike. Creates `wallets.json` (creator,
   feeClaimer, households, supporter, installer, config, mint) and prints
   every wallet address. Fund the **creator** address it prints with
   devnet SOL first (about **0.25 SOL** covers the ~0.0914 SOL threshold,
   the 0.03 SOL distributions and fees); the script distributes to the
   other wallets itself. On a fresh clone, run it once to generate and
   print the creator address, fund that address, then run it again.
2. `src/rehearsal.mjs` — full-size rehearsal. Reuses creator/feeClaimer/
   installer from `wallets.json`, creates `wallets2.json`. Fund the same
   **creator** wallet with about **2 SOL devnet** before running: it
   distributes 0.095 SOL to each of ten households, 0.06/0.05 SOL to the
   supporters and 0.02 SOL to the feeClaimer, then tops the pool up to
   the ~1.005 SOL threshold and pays fees.
3. `src/multisig.mjs` — multisig campaign. Reuses wallets from
   `wallets.json`/`wallets2.json` and household addresses from
   `state2.json`, creates `wallets3.json`. Fund the **creator** wallet
   with about **0.5 SOL devnet** (0.201 SOL threshold, multisig/rent and
   fees; the creator supplies the majority of the raise via the top-up).

Recorded state files are evidence and are never silently overwritten:
`state.json`, `state2.json` and `state3.json` are committed in this repo,
so on a **fresh clone every script refuses to rerun** because a completed
run is already recorded. A deliberate new run must pass
`--force-new-run`, which writes a timestamped state file
(`state-<timestamp>.json`, etc.) and leaves the recorded file untouched.
Note a forced rerun still reuses the same wallet files and may reuse
existing on-chain pools; it is a new recording, not a clean slate.

```bash
npm install
npm test                               # unit tests only; no transactions
node src/spike.mjs --force-new-run     # 1. scaled spike (fresh clone: flag required, see above)
RESUME=1 node src/spike.mjs            # resume an incomplete spike from graduation
node src/rehearsal.mjs --force-new-run # 2. full-size rehearsal (~2 SOL devnet on creator)
node src/multisig.mjs --force-new-run  # 3. multisig campaign (~0.5 SOL devnet on creator)
node src/inspect.mjs                   # read-only config/pool inspection
node src/recover.mjs --confirm         # consolidate devnet balances to creator
```

## Safety

- **Devnet scripts are devnet-only.** spike/rehearsal/multisig/inspect/
  recover refuse a non-devnet RPC endpoint and verify the devnet genesis
  hash (`src/devnet-guard.mjs`). The separate mainnet launch script
  `src/mainnet-launch.mjs` requires `--confirm-mainnet`.
- Wallet seeds are generated into `wallets*.json` (gitignored). Devnet
  keys must never be reused on mainnet, and private keys must never be
  committed or printed to logs.
- `recover.mjs` moves balances and therefore requires an explicit
  `--confirm` flag.
- Campaign pool creation uses `token-metadata.json` as token metadata.
  Scripts read its URI from `TOKEN_METADATA_URI`, defaulting to the raw
  GitHub URL for that file. The metadata image is the Kinvolt K-bolt logo
  (`app/assets/logo-mark.png`).
- Public devnet RPC airdrop is closed (HTTP 410); fund wallets via
  https://faucet.solana.com or https://0tx.io/drip.

## Configuration used in the tests

+1% price range, 90% migration fee, creator migration fee % 0, DAMM v2
migration, 0.25% base fee, dynamic fee off, quote collect mode. The 90%
configuration prioritises installation funding over post-graduation
liquidity; the resulting pool is thin and no post-graduation liquidity
is promised. Sell-back before graduation is a market exit, not a
guaranteed refund.

## Not yet production

Legal ownership and roof permission, electricity distribution and
metering rules, maintenance funding, household eligibility and leaving
rules, evidence submission/review, independent multisig signers and
recovery, on-chain credit enforcement, and trademark review all require
further work and review before any real-money deployment.
