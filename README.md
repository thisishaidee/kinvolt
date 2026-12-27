# Kinvolt devnet spike

Proves the Kinvolt transaction chain on Solana **devnet** with Meteora DBC:
flat (+1%) curve → buys/sell-back → pre-graduation fee withdrawal blocked →
graduation → DAMM v2 migration → migration-fee withdrawal by fee_claimer →
installer payment. Results in `RESULTS.md`.

## Run
```bash
npm install
node src/spike.mjs        # full run (needs funded devnet wallets, see below)
RESUME=1 node src/spike.mjs   # resume from graduation if pool already exists
node src/inspect.mjs      # read config + DAMM pool + migration tx balances
node src/recover.mjs      # consolidate wallet balances back to creator
```

## Funding
Public devnet RPC airdrop is closed (HTTP 410). Fund wallets via
https://faucet.solana.com (web) or https://0tx.io/drip (agent faucet, 0.1 SOL).
Wallets are generated on first run into `wallets.json` (gitignored, devnet only —
never use these keys on mainnet).

## Config
90% migration fee, creator migration fee % 0, fee_claimer = multisig stand-in,
DAMM v2 migration, 0.25% base fee, dynamic fee off, quote collect mode,
+1% price range, threshold 0.09140374 SOL (scaled to available faucet funds).

## Full-size rehearsal + registry (26 Dec 2026, RESULTS2.md)
~1.005 SOL threshold, 10 households + 2 supporters, all gates passed,
real DAMM v2 sell quotes captured, household registry/power-credit module
(`src/registry.mjs`, off-chain signature-gated demo — disclosed in RESULTS2).
```bash
node src/rehearsal.mjs            # needs ~2 SOL devnet on creator wallet
node --test src/registry.test.mjs # registry unit tests
```

## Multisig + anchored registry (26 Dec 2026, RESULTS3.md)
Real Squads 2-of-3 multisig (`@sqds/multisig`) as DBC fee_claimer: fresh
~0.201 SOL campaign graduated, migration fee withdrawn and installer paid
atomically through the multisig after 2 approvals; execution with 1 approval
proven to fail. Registry snapshot hash + redemption receipt anchored on-chain
via Memo txs (balances/enforcement still off-chain, disclosed).
Run: `node src/multisig.mjs` (resumable).
