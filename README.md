# Kinvolt — devnet demonstration

Kinvolt is a design for shared solar installations for shared buildings,
financed collectively on Meteora DBC. Anyone can fund the roof; only
verified households can spend the power.

This repository is a **Solana devnet demonstration**. It uses test assets
only; no real funds are involved and no real electricity is delivered.
Power credits are simulated allocations.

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
   two-of-three multisig. Execution with one approval was proven to fail.

The multisig members in that campaign were **demo wallets controlled by
one operator**, not three independently controlled household
representatives. The creator also supplied the majority of that smaller
campaign's raise through the final top-up to the threshold. The Squads
threshold was genuinely enforced, but signer independence and compound
governance legitimacy were not demonstrated.

The household registry (`src/registry.mjs`) is an off-chain module:
signature checks, single-use nonces and simulated balances are enforced
in that module, not by an on-chain program. A hash of a registry snapshot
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

## Campaign record

`campaign-record.json` links every recorded proof (funding rehearsal,
multisig campaign, registry anchor/receipt) with separate-test labels;
the website Campaign record section renders the same trail. The registry
module optionally persists state to a JSON file (atomic write) so balances
and nonce replay protection survive restarts; authoritative on-chain
enforcement remains future work. CI runs unit tests only
(`.github/workflows/test.yml`); transaction scripts never run in CI.

## Interface

`app/index.html` is the canonical demonstration page (landing page plus
three screens: collective funding, installation verification, household
power allocation). `app/screen1-mockup.html`,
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

```bash
npm install
npm test                          # unit tests (registry, devnet guard, accounting, allocation)
node src/spike.mjs                # scaled spike (funded devnet wallets needed)
RESUME=1 node src/spike.mjs       # resume spike from graduation
node src/rehearsal.mjs            # full-size rehearsal (~2 SOL devnet on creator)
node src/multisig.mjs             # multisig campaign (refuses to overwrite a completed state3.json)
node src/multisig.mjs --force-new-run  # deliberate new run; writes timestamped state
node src/inspect.mjs              # read-only config/pool inspection
node src/recover.mjs --confirm    # consolidate devnet balances to creator
```

## Safety

- **Devnet only.** Every script refuses a non-devnet RPC endpoint and
  verifies the devnet genesis hash before running
  (`src/devnet-guard.mjs`). Set `SOLANA_RPC_URL` only to a devnet
  endpoint.
- Wallet seeds are generated into `wallets*.json` (gitignored). Devnet
  keys must never be reused on mainnet, and private keys must never be
  committed or printed to logs.
- `recover.mjs` moves balances and therefore requires an explicit
  `--confirm` flag.
- Campaign pool creation uses `token-metadata.json` as token metadata.
  Scripts read its URI from `TOKEN_METADATA_URI`, defaulting to the raw
  GitHub URL for that file. The metadata image is a placeholder and must
  be replaced with the final hosted logo before production use.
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
