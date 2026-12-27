# Kinvolt devnet spike — RESULTS (26 Dec 2026)

**Verdict: full transaction chain PASSED on Solana devnet**, scaled down because devnet SOL funding is severely limited (see Funding). SDK: `@meteora-ag/dynamic-bonding-curve-sdk@3.0.1` + `@solana/kit`. Quote: wrapped SOL (NATIVE_MINT) — chosen because devnet USDC has no clean faucet and SOL quote is the SDK's native path (swaps wrap/unwrap automatically).

## Addresses
- Config: `FztktP3mYrrvNkmX72gjgRDD6LGQR8xGorrCXBShD1CH`
- Base mint (Kinvolt/KINV, 6dp, supply 10,000): `NEPjeDVwyDhHTpofpW82ire2JzGBkxssQufE2ZJ1oS9`
- DBC pool: `GAbm4qKCwtmcdozzxMzydouSQNJQdsXfQF778EYsWjZB`
- DAMM v2 pool: `7M1ueTDfu8WtXfA6xgvPrN9qdWdaoyBg5y4fFR1bmKmc`
- Creator: `EUXDdYVV4ute9FdQcQHWvkNZb3U2iwGwV5psA6fSFGYH`
- Fee claimer (multisig stand-in): `G73Tsw7BmcwMpH1rkTDP6e4qj8D5io3r7ihSMwoHkn9w`
- Installer: `asauhZ6TXVLtPVgnHwBunjN2j5sKuNQ5rHXhcScGQHm`

## Config as built
- Curve: `buildCurveWithCustomSqrtPrices`, single segment, start price 0.00001 SOL/KINV → migration price 0.0000101 (**+1% range achieved**)
- Migration quote threshold: 91,403,740 lamports = **0.09140374 SOL** (scaled-down demo; model target was ~1 SOL, funding forced ~0.09)
- Migration fee **90%**, creator migration fee percentage **0** (100% to fee_claimer)
- Migration option DAMM v2, migrated pool fee FixedBps100, partner permanent-locked LP 100%
- Base trading fee 25 bps fixed (0.25%), dynamic fee **off**, collect fee mode quote, creator trading fee % 0

## Steps (all devnet, explorer cluster=devnet)
| Step | Result | Tx |
|---|---|---|
| Create config | PASS | https://explorer.solana.com/tx/5fnqVWGEjcphzT1P2iZ4q6RkTiUCiFyDHbL8JFd6eecZvdk9Ua9QjVAqFAYXXWjr9XaPghWZm7UkKH9gUDATSp8t?cluster=devnet |
| Create pool | PASS | https://explorer.solana.com/tx/4ia5DY9z1RSJ51txtrykvbWKc3oHP6k7sLhAbCTB3KmrLdQ8c62R4U1K6gLhL8uFBe8Voab3J8WE6N9hBEpNZGEC?cluster=devnet |
| Buy household1 0.02 SOL | PASS, out 1,992.830610 KINV | https://explorer.solana.com/tx/Xv2gxfzKMercGjsmbJi89MpiNd24PmTYzmbnnvEQgZ1WZM7c6DMcxgZmF35BrN51mY7mqFSHNYaYc135AQWxcmW?cluster=devnet |
| Buy household2 0.02 SOL | PASS, out 1,988.501256 KINV | https://explorer.solana.com/tx/MrYciFCYaxR35ozzYoKyTvM1u9VY42vKmfy1S8dkXR8wUdmKYXYk6MX7dtE34RcLMgmqvavk7MLKzWEMPH875oi?cluster=devnet |
| Buy supporter 0.01 SOL | PASS, out 992.631526 KINV | https://explorer.solana.com/tx/ghRE5RrndXYyuoGJBrGDcxshASHk9zYGoj5XrwV4eNqShaThLpE4ioFHFJgA4ubz45Cp88PgSnf31ANKyffmdcA?cluster=devnet |
| Sell-back household1 half (996.415305 KINV) | PASS, out 0.009987969 SOL | https://explorer.solana.com/tx/5j474ks53mEu8Ac1a49mBkbGqD4Zbc8ARUtKEKgaAeauo9hU5AYJEKxhZCb5XNfCuPuEf4s4DJwtXnaHvxeU6mgo?cluster=devnet |
| Withdraw migration fee BEFORE graduation | **FAILED AS EXPECTED** (`Transaction simulation failed`) | — |
| Top-up buy creator 0.05167092 SOL → reserve = threshold exactly | PASS | https://explorer.solana.com/tx/2NCyMSaND9M8wK4e3GDz1hR1MPJA7pqzJyzZoYPRZXNcnnru7tC9tzhRUsQqCpkztEVfEBHFRTasbtmkGSxioKox?cluster=devnet |
| Migrate to DAMM v2 | PASS, isMigrated=1 | https://explorer.solana.com/tx/4p51d9PZAQmtziQYxdjYmAg1JffhQQX7VrC1gWJs7iVc11AfSHZrY84y7g9F3NYxrBDrtXMS5xPvHe2RBq2jB6xA?cluster=devnet |
| Withdraw migration fee as fee_claimer | PASS, received 0.082258366 SOL net of 5,000-lamport tx fee (gross 0.082263366 = 90% of threshold ✓) | https://explorer.solana.com/tx/67dLVW2exZ1ChoPbup2xFTqPHeDszGuW6EQizdasyYfrNKzhrays8rDWQK4U7zBVTRkBK9ANfwQWweYtX7eqhXJG?cluster=devnet |
| Pay installer 0.082263366 SOL | PASS, installer balance 0.082263366 SOL | https://explorer.solana.com/tx/44aEhE8Rw4b48ABacYVtbU4T39vPejh1jJo3BP3ghkynB8oRcuLBFjZnsFN58xWadUdctHiVWK14nN1KoWxajc4k?cluster=devnet |

## Reserve accounting (matches simulator model)
| Step | Gross in (SOL) | Fee 0.25% | Quote reserve after (SOL) |
|---|---|---|---|
| Buy h1 | 0.02 | 0.00005 | 0.01995 |
| Buy h2 | 0.02 | 0.00005 | 0.03990 |
| Buy supporter | 0.01 | 0.000025 | 0.049875 |
| Sell-back h1 half | out 0.009987969 | 0.000020027 on output | 0.039861998 |
| Top-up | 0.05167092 | 0.000129178 | **0.09140374 = threshold exactly** |

Gross buys total 0.10167092 SOL ≠ reserve 0.09140374; difference = trading fees + sell-back proceeds. Confirms gross≠reserve accounting from the model. Note: SDK quote `tradingFee` field shows only the non-protocol portion (e.g. 40,000 of the 50,000 lamport fee); reserve movement reflects the full 0.25%.

Sell-back check: h1 paid 0.01 SOL for the half sold, received 0.009987969 — small loss, no early-exit profit at +1% curve. ✓ fairness goal.

## Migration amounts (exact, from migration tx token balances)
- DAMM v2 deposited quote: **9,122,094 lamports (0.009122094 SOL)** = 10% of threshold × 0.998 (0.2% protocol fee) ✓ matches model formula
- DAMM v2 deposited base: **903,177,627 (903.177627 KINV)**
- Remaining in DBC vault: base 1,810,374; quote 82,560,857 lamports (migration fee 82,263,366 + accrued trading fees)
- Position NFT (partner, permanent locked): `CjYnCmYyGt5ghxy6W9caZcNVrPipAwh3VGMwbtx25Trc` held by fee_claimer

## Funding blocker (important)
Public devnet RPC faucet is **closed**: `requestAirdrop` returns HTTP 410 "The RPC faucet is closed on this cluster" (since ~Dec 2026). Funded via agent faucet 0tx.io/drip: 0.1 SOL × 2 wallets, then IP limit (0.1 SOL/24h new IP; next available ~19:29 UTC 26 Dec). Total budget 0.2 SOL forced threshold scale-down from ~1 SOL to 0.0914 SOL and wallet consolidation. For a bigger rehearsal: use faucet.solana.com web faucet (browser, 2 req/8h, up to 5 SOL) or wait for drip limits to reset.

## Failures encountered (honest log)
1. Airdrop 410 Gone — worked around via 0tx.io drip (above).
2. First top-up attempt overshot curve by 100,000-lamport buffer → SDK `InsufficientLiquidity`. Fixed with exact gross-up `(need×10000+9974)/9975`.
3. Resume run re-funded households and drained creator (script bug); recovered by consolidating balances back (`src/recover.mjs`). No funds lost; extra transfer txs on devnet only.

## Next steps
1. Household registry + power credits (verified redeem / unverified rejected) — Day 4 roadmap item, not in this spike.
2. Real multisig (Squads) as fee_claimer instead of stand-in wallet; test withdrawal requires multisig approval.
3. Optional larger-scale rehearsal (~1 SOL threshold) once web-faucet funding is available.
4. Frontend three screens wired to this pool/config state.
