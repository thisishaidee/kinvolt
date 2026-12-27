# Kinvolt demo-limit fixes — RESULTS3 (26 Dec 2026)

**Verdict: BOTH LIMITS FIXED on Solana devnet.** (1) Installer funds now sit behind a real Squads 2-of-3 multisig — withdrawal + installer payment executed only after 2 approvals, and execution with 1 approval was proven to fail. (2) Household registry snapshot and redemption receipt are anchored on-chain via Memo program transactions. Thin post-graduation liquidity is unchanged by design (see §3). Devnet only; credits are simulated kWh.

## 1. Real Squads multisig as fee_claimer

SDK: `@sqds/multisig@2.1.4` (Squads Multisig Program v4, `SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf`).

- Multisig PDA: `3NJjF9guzs4MS89pjoFGUAPBj3ZZ51USbdruyi1cAcp7`
- Vault PDA (index 0, = DBC `fee_claimer` + leftover receiver): `4hEeqw2zG2ZpFzhpL3uH3vtjCzGvkXnR4ZETAU3FqhSR`
- Members (2-of-3, all permissions): creator `EUXDdYVV4ute9FdQcQHWvkNZb3U2iwGwV5psA6fSFGYH`, former stand-in fee claimer `G73Tsw7BmcwMpH1rkTDP6e4qj8D5io3r7ihSMwoHkn9w`, household1 `8WZN5N4HRHbwxk2N5j7mzaMZWWqvsBUf5aCowjesBCZv`
- Create tx: [42KQbKX4…](https://explorer.solana.com/tx/42KQbKX4TTsqanJpSHfY4Ny48SoVmtXP7cHTYKxoAtxmaRFhZLSody3CyKpjFanVKv3sWYHwUPLzdt3G3NkVNQRt?cluster=devnet)

Fresh small campaign: config `GUCH6NcaedAKN6pLwrqFHkWWFfJiCiPGUNFsxavacWus`, mint `Bd61XiYGaYkJ12DCLByq3aEdaC23JRR1mhWfCZZj7grx`, DBC pool `GPbrmBAMV3azo6AT8v1GrFDBQCJYt8afgfKcKh5CAsjJ`, supply 22,000, +1% curve, threshold **0.20108823 SOL**, migration fee **90%**, creator migration % **0**, DAMM v2 migration.

| Gate | Result | Tx |
|---|---|---|
| Create config (fee_claimer = vault PDA) | PASS | [tx](https://explorer.solana.com/tx/1gj1vQbf6MZ7YUQNPzyxD1NCF7hbDxg24gRXQimG1yce8Z8TK4HshPaPRfp6a3AQ872u9MSeeXLqwjmuWuyp7jP?cluster=devnet) |
| Create pool | PASS | [tx](https://explorer.solana.com/tx/XxZ6fyQr7qQXYmU8AkKnZNbmVbvZb7A2RrmRHBpwTWieRdh2mmhUdQNyvdtR65XNM3PaiNHW3VcLwdaUhBzzf32?cluster=devnet) |
| Buys: household1 0.02 + supporter1 0.02 + creator top-up 0.161592211 SOL → reserve = threshold exactly | PASS | [household](https://explorer.solana.com/tx/JDHGQYJP8pqBEne4UfERpxU2U9xc8kGoTiLMFLsdZ97ijcoVwb38E2CTK41zZFCo4gw8Q8BtfXwPLt5xvfYhhfZ?cluster=devnet) · [supporter](https://explorer.solana.com/tx/2Qh7kt7AmniEjHdDFdPHcMaXbgpuuFtfHLRUaSqwQW7bgh6bZPjqrkzfhGJJHdphBCzyKwLZiYi3Drxi1Kx8eFTD?cluster=devnet) · [top-up](https://explorer.solana.com/tx/2Z31ruqwFv2fxCLDmuU6gL144ffFts7sNvzYsPY9z1GNbgX1V1YS3NLLq4mojMNxGBaSDG8t3L9D1W5yVmotzFAu?cluster=devnet) |
| Migrate to DAMM v2 | PASS | [tx](https://explorer.solana.com/tx/TCxUMgmppmXZzWDc6hjah8JQLPn54dgzXkVL7tBD9bDdVStqBk1nbX3q69LzsH925x2cnMwquWMb5bMKVCmggbR?cluster=devnet) |
| Vault transaction create (idx 1): DBC `partnerWithdrawMigrationFee` (sender = vault PDA via `createNoopSigner`) + transfer 0.180979407 SOL vault → installer, atomically in one multisig tx | PASS | [tx](https://explorer.solana.com/tx/2PR1ZKWSr7aZMePvRM1UeNfG5y2gMGEwBk84sDzsvZDHNNEUvZVMFYAdZSu3xaswV84XpSAZ9mHqXYooh4PdCD4q?cluster=devnet) |
| Proposal create + approve #1 (creator) | PASS | [proposal](https://explorer.solana.com/tx/3P35AhdoBQU5umhyrsXmKUY8FgXRiE7u1L7DD3346xpvCyVgybwssyScP2gtaSbFtwH2RGHJN7sYwfkN9yu2CbgZ?cluster=devnet) · [approve 1](https://explorer.solana.com/tx/56bvyXSXb8WSh7QHkmYaV5U1HUpmM3igbcXhjxuysyEbzxTDcDBMHCw9ebKmgRoHPmDzHaxdFTZoXHubCT4ignKS?cluster=devnet) |
| **Execute with only 1 approval** | **FAILED AS EXPECTED** (`Invalid proposal status` — threshold 2 not met) | — |
| Approve #2 (household1) | PASS | [tx](https://explorer.solana.com/tx/2f7e8pvEpEgzYXhtViyTyYaVxW1FKvNzyGaHj4T8RDJPgD34WHdn1Eqk7Z9HDAJhwg3Q6fBDCzYdBkSM53nrcACX?cluster=devnet) |
| Execute (2 approvals): migration fee withdrawn to vault, installer paid | PASS — installer `asauhZ6TXVLtPVgnHwBunjN2j5sKuNQ5rHXhcScGQHm` 0.987160428 → 1.168139835 SOL (**+0.180979407 = 90% of threshold ✓**) | [tx](https://explorer.solana.com/tx/4GF9ghXPPM4z59nkPioiK13XTtDcet4JuAPdUViDYTm18SAhgmncir4EPrYPNuaWZUn35aU86EGrWvbTAh8uRaxM?cluster=devnet) |
| Clean threshold re-proof (idx 2 and 3, 0.001 SOL vault → installer each): approve 1 → execute **FAILED AS EXPECTED** → approve 2 → execute PASS | PASS (twice) | idx2: [approve1](https://explorer.solana.com/tx/3CVob7aWHu8MY94jYmaH4LsdeFeMDys2x3GEpxsBAwGnTUXhVvho6SeH6tFV8ywf7onDxtmj4NBNcyiea9n5gcr9?cluster=devnet) · [approve2](https://explorer.solana.com/tx/u6Kc3ZRAai12UJkQb1qaDAyc9HV28gH1Zky89xszdEAi2gDutLgTkuRDfXeHjugtBWfxzMrpnyurG5ac6gbKfCg?cluster=devnet) · [execute](https://explorer.solana.com/tx/3bjUwuGeANqstWyfkP1gpVznFeVQDykEvsf16EK79j3Pdb2ACtq5zScAW75onvA2QHQ56wA7gfXdQHTMxHApbYKy?cluster=devnet); idx3: [approve1](https://explorer.solana.com/tx/4m7PFyXR5Z7rZMVnS7mZS8TomYT3jYeKmGrt5aGGoBtApfFi2TVisRFfBUqU3Aup9GqPp9XFL9cuxYJhZ6RSfkdN?cluster=devnet) · [approve2](https://explorer.solana.com/tx/oU78yjGYE42E6pE3D1hGZmSaAGZLG5mDY1UtWesDwr1WcDt5rMJUNQVqywFarGXEhGmGmo18isLYPsKtkm353QG?cluster=devnet) · [execute](https://explorer.solana.com/tx/42EGL5z6o15eUj8TmbzwxMcQxTPWYS7rB9KYjkQydouMYQ3rYpi4uNC4dWqdvKYkpofGxmyXUR73T4A3wxakeEFp?cluster=devnet) |

Final balances: installer **1.170139835 SOL** (= 0.987160428 + 0.180979407 + 0.001 + 0.001 ✓), vault 0.008 SOL (0.01 rent float funded by creator, minus two 0.001 proofs; wSOL ATA rent returned on close), creator ~4.444 SOL.

Notes: vault needed a small SOL float because the DBC withdraw instruction creates the vault's wSOL ATA with the vault as rent payer. Members are existing project demo wallets — production would use real compound representatives with separate devices/keys.

## 2. Registry anchored on-chain (Memo program)

No custom program deployed. What is on-chain vs off-chain, honestly:

**On-chain (immutable, timestamped, signed):**
- Registry snapshot anchor: SHA-256 `4f93869f443ca62fbccc66be7f24e9ea9293f092014220f80ebf8cd953b2f54c` of the full snapshot JSON (10 verified households, 50 simulated kWh each, campaign `compound-001-devnet-multisig`; file `registry-snapshot3.json`) in a Memo tx signed by creator: [tx](https://explorer.solana.com/tx/2zhVbb4SEbnT2XG5UKwrjopjNkT7xrT6acjzuKKKiTZGuZWm6nD8gdryNPi6a4LDA7uLP4LJs27B3S5q9dy4S9DY?cluster=devnet) (an identical earlier anchor also landed: [tx](https://explorer.solana.com/tx/2R6fZVvSrursnJmFHVttdXhoyHjVuDxt4rwGm4H72y3CrzxTnu8BWuQe4nYtytc8xqWQVF6kCN93vMZePfoyS5v?cluster=devnet)). Anyone can re-hash the published snapshot and verify the registry was not altered after anchoring.
- Redemption receipt: Memo tx co-signed by creator **and household1** recording wallet, 12.5 simulated kWh, nonce, receipt SHA-256 `5e5981ad48165bbd0afd6015974aabdddeb8a5d7728a738bc2495abeae2f8253`: [tx](https://explorer.solana.com/tx/5MzfEUGd18J4oX5GiXjJEzHL5QwRcT8eQ6SWPq7wcjUHmanAv9wyw7AEjZFfP64atYsBRCy3Dm5LEw7RFBebiyTc?cluster=devnet)

**Still off-chain (disclosed):** live credit balances, nonce tracking, and the redeem/reject decision run in `src/registry.mjs`. The chain anchors *what the registry was* and *that a redemption happened with the household's signature*; it does not enforce balances. A production version moves registry + balances into an on-chain program.

| Gate | Result |
|---|---|
| Verified household1 redeems 12.5 simulated kWh (50 → 37.5) + on-chain receipt | PASS |
| Unverified supporter1 redeem (valid own signature) | **REJECTED** ("wallet is not a verified household") |
| Replay same nonce/signature | **REJECTED** ("nonce already used") |
| Unit tests `node --test src/registry.test.mjs` | 1/1 PASS |

## 3. Thin liquidity — confirmed design trade-off, not changed

The 90% migration fee is deliberate and stays: it prioritises installation capital (90% of the raise pays the installer) over post-graduation trading depth (10% seeds DAMM v2). Real quotes from RESULTS2 stand (100 KINV sell ≈ 2% impact, 10,000 KINV ≈ 51%). Kinvolt must never promise post-graduation liquidity; the honest exit is pre-graduation sell-back. Lowering the fee to deepen the pool would underfund the roof — the opposite of the product's purpose.

## Failures / honest notes during this run
1. Devnet RPC propagation lag caused transient `InvalidTransactionIndex` / `AccountNotInitialized` on proposal create/approve right after vault-tx creation; retries + resume checks fixed it. No funds lost.
2. First execute attempt failed: vault had 0 SOL to pay wSOL ATA rent inside the withdraw instruction. Fixed by funding vault 0.01 SOL float.
3. Supporter1 wallet was underfunded for its buy; topped up from creator.
4. Memo confirmation websocket timed out once although the tx landed finalized; switched to status polling.
5. Balance reads immediately after execute showed 0 received (RPC lag); final balances above verified after settlement.

## Reproduce
```bash
npm install   # includes @sqds/multisig@2.1.4
node src/multisig.mjs            # resumable; creates multisig + campaign, executes via 2-of-3, anchors registry
node --test src/registry.test.mjs
```
Raw state: `state3.json`, log: `multisig.log`, snapshot: `registry-snapshot3.json`. Keys in `wallets3.json` (gitignored, devnet only, never printed).
