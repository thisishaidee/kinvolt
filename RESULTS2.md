# Kinvolt full-size devnet rehearsal + registry — RESULTS2 (26 Dec 2026)

**Verdict: ALL GATES PASSED on Solana devnet** at full demo scale (~1 SOL threshold, 10 households + 2 supporters), plus household registry/power-credit demo after migration. Devnet only; no mainnet, no real money, credits are simulated kWh.

## Addresses
- Config: `Gqneu7XTLna3FJ7pFoRb3MFJXGpzVpAEedxTFGcpRNgL`
- Base mint (Kinvolt/KINV, 6dp, supply 110,000): `8br8F82YP2S56RvCsvLgJP8VWD2Jab2vkA7FM51KGiJi`
- DBC pool: `FBqLHBZG2HAU8p9h1fRGiJMA3VExT4GgNiMF8f7gbnT5`
- DAMM v2 pool: `HBr43RtBjFD95sEqtm44b7WX1dRDaemxAyscn7SVL4ZZ`
- Creator: `EUXDdYVV4ute9FdQcQHWvkNZb3U2iwGwV5psA6fSFGYH`
- Fee claimer (multisig stand-in wallet — real Squads multisig NOT yet done, disclosed): `G73Tsw7BmcwMpH1rkTDP6e4qj8D5io3r7ihSMwoHkn9w`
- Installer: `asauhZ6TXVLtPVgnHwBunjN2j5sKuNQ5rHXhcScGQHm`
- Supporter1: `3wcwUYrTxzDGFjRT5Va9oCAyQsfcg7iTUs9UsZn517wt` · Supporter2: `8p1ExZURAfmumNZaFg1RFmprQtkNSRZ15ScMJ5VmLAXq`
- Household 1: `8WZN5N4HRHbwxk2N5j7mzaMZWWqvsBUf5aCowjesBCZv`
- Household 2: `7ASJCr9qcZRVMh4mqXmu7QE3XiU4H1NhJCKmKmDESjLb`
- Household 3: `62rm2sT7gRsWFYwGh7fX1ScX7peczLJvdGc1nCpa1agQ`
- Household 4: `H3zHMqEjL7ZEGUt3x4bhArZhE739jUedudjJYFF6nN5y`
- Household 5: `5pioECW9EJji9oQHSkjgVRZFhis9xPqkgjbHMNUTJTB1`
- Household 6: `B26YUy2TNcTFeGsnpUTGVBfagmxuYmJU97haEw3QbUfj`
- Household 7: `4MkDf4qf2ZenmH53Mzrpo7uGe2ndJmSuoNs56zEcYDw2`
- Household 8: `GWYKSYh9xNKJRXnSRua5AcxngK6Td3fJMWwRz3NBxsSz`
- Household 9: `8Q4z7iGpkYDSqieaTriDLa6QKGXYh9CF7gE6yYq4ckFM`
- Household 10: `425nMxBiGy68Do9qrE8GuTSwMgvr8T14Lgpv3G4g8mA3`

## Config as built
+1% curve (0.00001 → 0.0000101 SOL/KINV), migration threshold **1.00544118 SOL**, migration fee **90%**, creator migration fee % **0**, DAMM v2 migration (FixedBps100), partner permanent-locked LP 100%, base fee 0.25%, dynamic fee off, quote collect mode. Creator funded via web faucet (~6.07 SOL); creator ended at ~4.75 SOL.

## Gates
| Gate | Result | Tx |
|---|---|---|
| Fund 10 households + 2 supporters + fee claimer | PASS | [tx](https://explorer.solana.com/tx/43LVB7XcVjnAvnRRDUTjTBsw6ckYC2cmWUS9kQni8aFENAvSNz5LT4ZUKbkkthP2qXhTMAtGt7qGLa3zupPVsVmJ?cluster=devnet) |
| Create config | PASS | [tx](https://explorer.solana.com/tx/5kqmHyH24XepAxadyBiMAKAQ4ZLavNzNYdM6CnypP5ccRRBLU3Kqq8V5BgALYtCYzN5owfg7GkWDBVX7b7eR4B9w?cluster=devnet) |
| Create pool | PASS | [tx](https://explorer.solana.com/tx/4yumFdBkHLT3PvxoBACwBzQmHr4RfA5SiEuq3U46sv8HCgKE5bXn9xVhccm8C3fKxvySuPxXeQUbo1ExNJDhLKWq?cluster=devnet) |
| 10 household buys (0.09→0.065 SOL) + 2 supporter buys | PASS | see accounting table |
| Sell-back household1 half | PASS, received 0.04512031 SOL vs 0.045 paid for that half (+0.27%, negligible — matches simulator's +1%-curve prediction of ~500→500.40) | [tx](https://explorer.solana.com/tx/5tyTxTwtKRo8wJ63g6DP7ckSSpCWtiXFwcSmEPcEzydbvQDU4opFbhfc3Pk7UtHyvZv4cNCbviN8fiNCemuSjycY?cluster=devnet) |
| Withdraw migration fee BEFORE graduation | **FAILED AS EXPECTED** (simulation failed) | — |
| Top-up to threshold exactly (reserve = 1.00544118 SOL) | PASS | [tx](https://explorer.solana.com/tx/3m1tAAyiXeoYJEyaKn3PcgdF74FTL7YsSLALTnZ9gSo7oRQe8wWvEmBQLPVwYw7aZC86JGoWHMWZsmBGysutKG9M?cluster=devnet) |
| Migrate to DAMM v2 (isMigrated=1) | PASS | [tx](https://explorer.solana.com/tx/3xswmk5Rv5fPHcZyaxSsZw2puAqcsAXrg28vuqRtsJLzhXJQuthNvjhrZ1psUr8JvTGzK3urFeWKiEYJAypBrDvj?cluster=devnet) |
| Withdraw migration fee as fee_claimer | PASS, 0.904892062 SOL net of tx fee (gross 0.904897062 = 90% of threshold ✓) | [tx](https://explorer.solana.com/tx/5AEtR3kUiwvuUiuMXCccBRsLuk8vQXu9QKkGhCQ4ggcWCPoVcHHSTMbNC9H3TnV2Z9EhCUmXq2bge9sWWg2eWkZ9?cluster=devnet) |
| Pay installer 0.904897062 SOL | PASS (installer 0.082263366 → 0.987160428 SOL) | [tx](https://explorer.solana.com/tx/39GXpG9W59VHC1G9dgcyJmvEHidjQfrV1yaefixqxNRVtWAi3pGjctiiZ9cpDWsvrKwTtzvNQscM4ko7zU9EdhyC?cluster=devnet) |
| Registry: verified household redeems 12.5 simulated kWh | PASS (50 → 37.5 kWh remaining) | off-chain module, see below |
| Registry: unverified supporter redeem | **REJECTED** ("not a verified household") | — |
| Registry: replay same nonce/signature | **REJECTED** ("nonce already used") | — |

## Reserve accounting vs simulator
Gross buys total **1.053307844 SOL** ≠ reserve/threshold **1.00544118 SOL**; difference = 0.25% trading fees on every buy/sell + 0.04512031 SOL sell-back proceeds. Confirms gross≠reserve; dashboard must show them separately.

| Step | SOL in (buy) / out (sell) | Reserve after (SOL) | Tx |
|---|---|---|---|
| buy-household1-0.09SOL | 0.090000000 | 0.089775000 | [tx](https://explorer.solana.com/tx/pm1GqYD1o3gLswnUsr2qDG8oULnDqnUxK9jKycZ96KQyXtGk5rgKi6uWfFq3Q16tY3nmbP42ro5j6GSbpVFC9vJ?cluster=devnet) |
| buy-household2-0.085SOL | 0.085000000 | 0.174562500 | [tx](https://explorer.solana.com/tx/3Tgfd4XM99FX9msv7wXJsBmw8vX3fcLERvGi4yimHACzxAqTT18jEhscHqriF937SKYbBe684fMdLxJr2YdQYVPJ?cluster=devnet) |
| buy-household3-0.08SOL | 0.080000000 | 0.254362500 | [tx](https://explorer.solana.com/tx/28t95RV97EkbUPTRebaLgGviHQNcG8P8Q4ENRyffs5xfDEFnyoX34cjfaoXXUHt3QWVV2MDGtSJjkofxHwEX1Dfx?cluster=devnet) |
| buy-household4-0.08SOL | 0.080000000 | 0.334162500 | [tx](https://explorer.solana.com/tx/54wwubjqLz4NGjPJETsiR9rbrB7Z542Ag7dFMFyLcFrbkCv3xpo3XrRSygmA26rd9KrvWuuwW4XoUtgEYtgbfHco?cluster=devnet) |
| buy-household5-0.075SOL | 0.075000000 | 0.408975000 | [tx](https://explorer.solana.com/tx/56pJQLViwS5jEv1B63xaZvDU8r7FUdeWp66fkKvMVqp496XfEw7DLa2WdhTWtGZXrZPcbMQzV95oAjxPypC4QzCQ?cluster=devnet) |
| buy-household6-0.075SOL | 0.075000000 | 0.483787500 | [tx](https://explorer.solana.com/tx/HNwgqNTSk7brA1qp34psBv7AdDrEXhLJQtagBwfkUrc2KMVfzy11Cs4SyVwHL1L39N7w1n7yC8smr78MnKuCzCJ?cluster=devnet) |
| buy-household7-0.07SOL | 0.070000000 | 0.553612500 | [tx](https://explorer.solana.com/tx/h3djZ6iHGyN48uaJuf2J1FjcCNFCNw18osLqmxCzQaAtPEiEYsy5sL4f5wKNky7c4fbz3Mh5cMD8DdpEuDjzPnr?cluster=devnet) |
| buy-household8-0.07SOL | 0.070000000 | 0.623437500 | [tx](https://explorer.solana.com/tx/3i4LSR9z6oyFnczCXw4XeLnxmAFn5kEfRPDermmMfyhg1nMvW7xM2SE48tu4VaVQHZNAF9GaoXfW9ecXr8MkKsHT?cluster=devnet) |
| buy-household9-0.065SOL | 0.065000000 | 0.688275000 | [tx](https://explorer.solana.com/tx/2rLADwtF94fnJc5duRAT6fMUJf4ukaF3hyK22HS2STXyky4e3AwwJ1r7rds7tKAh9ueHX5TgaBWxGQ6jLM8XgT3J?cluster=devnet) |
| buy-household10-0.065SOL | 0.065000000 | 0.753112500 | [tx](https://explorer.solana.com/tx/2zN8LdUzByUkbyUPJQTUdENq3ezi6xCC3LZ9azVpBb8t6T7UA48uUJzXUMA8v5DXE19aYJpMqtoJAunwFxSzPZmk?cluster=devnet) |
| buy-supporter1-0.05SOL | 0.050000000 | 0.802987500 | [tx](https://explorer.solana.com/tx/3rYAiVDokxF3wWEztNBJx6ybS8eJY2QNiQUxLtwdZeBRPCJrvnJJTefKjzEGSSQFKJ9D1iKhgKJsPUbbqfC6uXmA?cluster=devnet) |
| buy-supporter2-0.04SOL | 0.040000000 | 0.842887500 | [tx](https://explorer.solana.com/tx/4EatTtgRFrNbSL54Bv4cxpYryxHwBZoVq1uMWU9cUYuYT7D4w7btrKhotpsWTfpLLzjnxZs1scWJ87YXKfqbj5Z9?cluster=devnet) |
| sellback-household1-half | 0.045120310 | 0.797654106 | [tx](https://explorer.solana.com/tx/5tyTxTwtKRo8wJ63g6DP7ckSSpCWtiXFwcSmEPcEzydbvQDU4opFbhfc3Pk7UtHyvZv4cNCbviN8fiNCemuSjycY?cluster=devnet) |
| buy-creator-topup-to-threshold | 0.208307844 | 1.005441180 | [tx](https://explorer.solana.com/tx/3m1tAAyiXeoYJEyaKn3PcgdF74FTL7YsSLALTnZ9gSo7oRQe8wWvEmBQLPVwYw7aZC86JGoWHMWZsmBGysutKG9M?cluster=devnet) |

## Migration amounts (exact, from migration tx token balances)
- DAMM v2 deposited quote: **100,343,030 lamports (0.10034303 SOL)** = 10% of threshold × 0.998 (0.2% protocol fee) ✓ model formula confirmed at full scale
- DAMM v2 deposited base: **9,934,953,489 (9,934.953489 KINV)**
- Remaining in DBC vault: quote 907,844,504 lamports (migration fee + accrued trading fees), base 19,909,860
- Partner position NFT (permanent locked): `Hi8gsKngGkYAw9rUXu9DABsPJe64oRQ779GiLmMLKcpV` held by fee_claimer

## Real post-graduation sell quotes (DAMM v2 SDK `getQuote`, live pool state, no trade executed)
Spot = migration price 0.0000101 SOL/KINV. This replaces the earlier constant-product approximation with real quotes — pool is thin, as predicted; do not promise post-graduation liquidity.

| Sell (KINV) | Spot value (SOL) | Quoted out (SOL) | Impact vs spot |
|---|---|---|---|
| 100 | 0.001010 | 0.000990 | 1.99% |
| 1,000 | 0.010100 | 0.009085 | 10.05% |
| 5,000 | 0.050500 | 0.033257 | 34.14% |
| 10,000 | 0.101000 | 0.049832 | 50.66% |

Note: even a 100-KINV sell (~0.001 SOL) loses ~2% (1% pool fee + impact); a household-size exit (5,000–10,000 KINV) loses 34–51%. Real exit remains pre-graduation sell-back.

## Household registry + power credits (`src/registry.mjs`, tests `src/registry.test.mjs`)
- 10 verified household wallets registered, 50 simulated kWh each (labelled simulated; no real electricity).
- Redemption requires Ed25519 signature from the household wallet over `kinvolt-redeem:<campaign>:<wallet>:<kwh>:<nonce>`, verified in-module; single-use nonces; balance checks. Run AFTER migration — no transfer-hook reliance (hook is revoked at graduation).
- Demo: household1 redeemed 12.5 kWh ✓; supporter1 (valid own signature, not registered) rejected ✓; replay rejected ✓. Unit tests also cover forged signature and over-balance rejection: `node --test src/registry.test.mjs` — 1/1 pass.
- **Enforcement disclosure:** off-chain registry service module, not an on-chain program. Signature + registry gate is the enforcement for the Shipmas demo; production would move registry/balances on-chain. Fee_claimer is still a stand-in single wallet, not a real Squads multisig.

## Failures / honest notes
1. No transaction failures in this run. Pre-graduation withdrawal failed as required.
2. Sell-back returned slightly MORE than paid (+0.27%) because price rose ~1% across subsequent buys — negligible but not zero; publish gain/loss disclosure, never call sell-back a refund.
3. Post-graduation liquidity is thin (quotes above) — funding-first 90% configuration trade-off, must be stated publicly.
4. Squads multisig fee_claimer and on-chain registry remain future work; both disclosed above.

## Reproduce
```bash
npm install
node src/rehearsal.mjs          # full-size rehearsal (needs ~2 SOL devnet on creator)
node --test src/registry.test.mjs
```
Raw state: `state2.json`, log: `rehearsal.log`. Keys in `wallets.json`/`wallets2.json` (gitignored, devnet only).
