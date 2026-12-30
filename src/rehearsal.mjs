// Kinvolt FULL-SIZE devnet rehearsal (~1 SOL threshold, 10 households).
// Devnet only. Reuses creator/feeClaimer/installer from wallets.json;
// new config/mint/households in wallets2.json (gitignored, never print seeds).
import fs from 'node:fs'
import crypto from 'node:crypto'
import {
  createSolanaRpc, createSolanaRpcSubscriptions, sendAndConfirmTransactionFactory,
  createTransactionMessage, pipe, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, appendTransactionMessageInstructions,
  signTransactionMessageWithSigners, assertIsTransactionWithBlockhashLifetime,
  createKeyPairSignerFromPrivateKeyBytes, getSignatureFromTransaction,
  setTransactionMessageComputeUnitLimit, address,
} from '@solana/kit'
import { getTransferSolInstruction } from '@solana-program/system'
import {
  DynamicBondingCurveClient, buildCurveWithCustomSqrtPrices, createSqrtPrices,
  TokenType, TokenDecimal, TokenAuthorityOption, BaseFeeMode, CollectFeeMode,
  MigrationOption, MigrationFeeOption, ActivationType, NATIVE_MINT, getCurrentPoint,
  deriveDammV2PoolAddress, DAMM_V2_MIGRATION_FEE_ADDRESS,
} from '@meteora-ag/dynamic-bonding-curve-sdk'
import { CpAmm } from '@meteora-ag/cp-amm-sdk'
import { HouseholdRegistry, signRedeem, redeemExpiry } from './registry.mjs'
import { assertDevnetEndpoint, assertDevnetRpc, rpcEndpointFromEnv, wsEndpointFromRpc } from './devnet-guard.mjs'
import { TOKEN_METADATA_URI } from './token-metadata.mjs'
import { installerAllocationLamports } from './accounting.mjs'
import { guardCompletedState } from './state-guard.mjs'
import { expectedFailureResult, isPoolIncompleteError } from './expected-failure.mjs'

// Refuse to overwrite the completed recorded run (state2.json ends at
// registry-demo). A deliberate new run must pass --force-new-run and writes
// a timestamped state file instead. Checked before any network/wallet work.
const { stateFile: STATE_FILE } = guardCompletedState({
  completedFile: new URL('../state2.json', import.meta.url),
  baseName: 'state2',
  completionStep: 'registry-demo',
})

const RPC = assertDevnetEndpoint(rpcEndpointFromEnv())
const rpc = createSolanaRpc(RPC)
await assertDevnetRpc(rpc, RPC)
const rpcSubscriptions = createSolanaRpcSubscriptions(wsEndpointFromRpc(RPC))
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })
const client = new DynamicBondingCurveClient(rpc)
const log = (...a) => console.log(new Date().toISOString(), ...a)
const explorer = (sig) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`
const sol = (lamports) => Number(lamports) / 1e9

async function send(instructions, feePayer, cuLimit) {
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send()
  let message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  )
  if (cuLimit) message = setTransactionMessageComputeUnitLimit(cuLimit, message)
  const transaction = await signTransactionMessageWithSigners(message)
  assertIsTransactionWithBlockhashLifetime(transaction)
  await sendAndConfirm(transaction, { commitment: 'confirmed' })
  return getSignatureFromTransaction(transaction)
}

// wallets
const old = JSON.parse(fs.readFileSync(new URL('../wallets.json', import.meta.url), 'utf8'))
const W2_FILE = new URL('../wallets2.json', import.meta.url)
let seeds = fs.existsSync(W2_FILE) ? JSON.parse(fs.readFileSync(W2_FILE, 'utf8')) : {}
seeds.creator = old.creator; seeds.feeClaimer = old.feeClaimer; seeds.installer = old.installer
const HOUSEHOLDS = Array.from({ length: 10 }, (_, i) => `household${i + 1}`)
const NAMES = ['creator', 'feeClaimer', 'installer', 'config', 'baseMint', ...HOUSEHOLDS, 'supporter1', 'supporter2']
for (const n of NAMES) if (!seeds[n]) seeds[n] = crypto.randomBytes(32).toString('base64')
fs.writeFileSync(W2_FILE, JSON.stringify(seeds, null, 2), { mode: 0o600 })
fs.chmodSync(W2_FILE, 0o600) // owner read/write only, even if the file already existed
const W = {}
for (const n of NAMES) W[n] = await createKeyPairSignerFromPrivateKeyBytes(Buffer.from(seeds[n], 'base64'))
for (const n of NAMES) log('wallet', n, W[n].address)

const state = { wallets: Object.fromEntries(NAMES.map(n => [n, W[n].address])), steps: [], accounting: [] }
const save = () => fs.writeFileSync(STATE_FILE,
  JSON.stringify(state, (k, v) => typeof v === 'bigint' ? v.toString() : v, 2))
const record = (step, data) => { state.steps.push({ step, ...data }); log('STEP', step, JSON.stringify(data)); save() }
const balance = async (addr) => (await rpc.getBalance(addr).send()).value

log('creator balance SOL', sol(await balance(W.creator.address)))

// fund households/supporters/feeClaimer from creator (one tx, many transfers)
const fundPlan = [
  ...HOUSEHOLDS.map(n => [n, 95_000_000n]),
  ['supporter1', 60_000_000n], ['supporter2', 50_000_000n], ['feeClaimer', 20_000_000n],
]
const toFund = []
for (const [n, amt] of fundPlan) if ((await balance(W[n].address)) < amt) toFund.push([n, amt])
if (toFund.length) {
  const sig = await send(toFund.map(([n, amt]) =>
    getTransferSolInstruction({ source: W.creator, destination: W[n].address, amount: amt })), W.creator)
  record('fund-wallets', { tx: explorer(sig), funded: toFund.map(([n, a]) => [n, sol(a)]) })
}

// config: supply 110,000 @ 0.00001->0.0000101 (+1%) => threshold ~1.005 SOL
const START_PRICE = 0.00001, MIG_PRICE = 0.0000101
const sqrtPrices = createSqrtPrices([START_PRICE, MIG_PRICE], TokenDecimal.SIX, TokenDecimal.NINE)
const curveConfig = buildCurveWithCustomSqrtPrices({
  token: { tokenType: TokenType.SPLToken, tokenBaseDecimal: TokenDecimal.SIX, tokenQuoteDecimal: 9, tokenAuthorityOption: TokenAuthorityOption.Immutable, totalTokenSupply: 110000, leftover: 0 },
  fee: { baseFeeParams: { baseFeeMode: BaseFeeMode.FeeSchedulerLinear, feeSchedulerParam: { startingFeeBps: 25, endingFeeBps: 25, numberOfPeriod: 0, totalDuration: 0 } }, dynamicFeeEnabled: false, collectFeeMode: CollectFeeMode.QuoteToken, creatorTradingFeePercentage: 0, poolCreationFee: 0, enableFirstSwapWithMinFee: false },
  migration: { migrationOption: MigrationOption.MET_DAMM_V2, migrationFeeOption: MigrationFeeOption.FixedBps100, migrationFee: { feePercentage: 90, creatorFeePercentage: 0 } },
  liquidityDistribution: { partnerLiquidityPercentage: 0, partnerPermanentLockedLiquidityPercentage: 100, creatorLiquidityPercentage: 0, creatorPermanentLockedLiquidityPercentage: 0 },
  lockedVesting: { totalLockedVestingAmount: 0, numberOfVestingPeriod: 0, cliffUnlockAmount: 0, totalVestingDuration: 0, cliffDurationFromMigrationTime: 0 },
  activationType: ActivationType.Timestamp, sqrtPrices,
})
const threshold = curveConfig.migrationQuoteThreshold
record('curve-built', { thresholdLamports: threshold.toString(), thresholdSol: sol(threshold), startPrice: START_PRICE, migrationPrice: MIG_PRICE, totalSupply: 110000 })

const existing = await client.state.getPoolByBaseMint(W.baseMint.address).catch(() => null)
if (!existing) {
  const { instructions } = await client.partner.createConfig({
    config: W.config, feeClaimer: W.feeClaimer.address, leftoverReceiver: W.feeClaimer.address,
    payer: W.creator, quoteMint: NATIVE_MINT, ...curveConfig,
  })
  record('create-config', { config: W.config.address, tx: explorer(await send(instructions, W.creator)) })
  const poolIx = await client.creator.createPool({
    baseMint: W.baseMint, config: W.config.address, name: 'Kinvolt', symbol: 'KINV',
    uri: TOKEN_METADATA_URI, payer: W.creator, poolCreator: W.creator,
  })
  record('create-pool', { baseMint: W.baseMint.address, tx: explorer(await send(poolIx.instructions, W.creator)) })
} else log('pool already exists, resuming')

const poolState0 = await client.state.getPoolByBaseMint(W.baseMint.address)
const poolAddress = poolState0.publicKey ?? poolState0.address ?? poolState0.poolAddress
record('pool', { pool: String(poolAddress), baseMint: W.baseMint.address, config: W.config.address })

async function poolInfo(label) {
  const p = await client.state.getPool(poolAddress)
  const ps = p.poolState ?? p
  const info = { label, quoteReserveLamports: String(ps.quoteReserve), quoteReserveSol: sol(ps.quoteReserve), baseReserve: String(ps.baseReserve), isMigrated: ps.isMigrated }
  record('pool-info', info); return ps
}

let grossBuys = 0n, sellProceeds = 0n
async function swap(who, amountIn, swapBaseForQuote, label) {
  const p = await client.state.getPool(poolAddress)
  const cfg = await client.state.getPoolConfig((p.poolState ?? p).config)
  const currentPoint = await getCurrentPoint(rpc, cfg.activationType)
  const quote = client.pool.swapQuote({ virtualPool: p, config: cfg, swapBaseForQuote, amountIn, slippageBps: 100, currentPoint })
  const { instructions } = await client.pool.swap({ owner: W[who], amountIn, minimumAmountOut: quote.minimumAmountOut, swapBaseForQuote, pool: poolAddress, referralTokenAccount: null })
  const sig = await send(instructions, W[who])
  const ps = await poolInfo(label + '-after')
  if (!swapBaseForQuote) grossBuys += amountIn; else sellProceeds += quote.outputAmount
  state.accounting.push({ label, who, side: swapBaseForQuote ? 'sell' : 'buy', amountIn: amountIn.toString(), quotedOut: quote.outputAmount.toString(), reserveAfterSol: sol(ps.quoteReserve) })
  record(label, { who, amountIn: amountIn.toString(), quotedOut: quote.outputAmount.toString(), tx: explorer(sig) })
  return quote
}

const ps0 = await poolInfo('initial')
if (ps0.quoteReserve === 0n) {
  const buys = [90, 85, 80, 80, 75, 75, 70, 70, 65, 65].map(x => x / 1000) // SOL, households
  let q1
  for (let i = 0; i < 10; i++) {
    const q = await swap(HOUSEHOLDS[i], BigInt(Math.round(buys[i] * 1e9)), false, `buy-${HOUSEHOLDS[i]}-${buys[i]}SOL`)
    if (i === 0) q1 = q
  }
  await swap('supporter1', 50_000_000n, false, 'buy-supporter1-0.05SOL')
  await swap('supporter2', 40_000_000n, false, 'buy-supporter2-0.04SOL')
  const sellQ = await swap('household1', q1.outputAmount / 2n, true, 'sellback-household1-half')
  record('sellback-check', { household1PaidForHalfSol: 0.045, receivedSol: sol(sellQ.outputAmount) })

  // pre-graduation withdrawal must fail
  try {
    const { instructions } = await client.partner.partnerWithdrawMigrationFee({ pool: poolAddress, sender: W.feeClaimer })
    const sig = await send(instructions, W.feeClaimer)
    record('withdraw-before-graduation', { result: 'UNEXPECTED SUCCESS', tx: explorer(sig) })
  } catch (e) {
    record('withdraw-before-graduation', { result: expectedFailureResult(e, isPoolIncompleteError, 'PoolIsIncompleted'), error: String(e.message || e).slice(0, 400) })
  }

  const ps = await poolInfo('pre-topup')
  const needNet = threshold - ps.quoteReserve
  const gross = (needNet * 10000n + 9974n) / 9975n
  log('topup gross SOL', sol(gross), 'creator bal', sol(await balance(W.creator.address)))
  await swap('creator', gross, false, 'buy-creator-topup-to-threshold')
}
await poolInfo('post-topup')
record('accounting-summary', { grossBuysSol: sol(grossBuys), sellProceedsSol: sol(sellProceeds), thresholdSol: sol(threshold) })

// migrate
let migSig
try {
  const mig = await client.migration.migrateToDammV2({ payer: W.creator, pool: poolAddress })
  migSig = await send(mig.instructions, W.creator, 600_000)
  record('migrate-damm-v2', { tx: explorer(migSig), firstPositionNft: mig.firstPositionNftKeypair.address, secondPositionNft: mig.secondPositionNftKeypair.address })
} catch (e) { record('migrate-damm-v2', { result: 'FAILED', error: String(e.message || e).slice(0, 600) }) }
await poolInfo('post-migration')

// DAMM pool address + exact deposited amounts from migration tx
const cfg = await client.state.getPoolConfig(W.config.address)
const dammCfg = DAMM_V2_MIGRATION_FEE_ADDRESS[cfg.migrationFeeOption]
let dammPool
for (const [a, b] of [[W.baseMint.address, NATIVE_MINT], [NATIVE_MINT, W.baseMint.address]]) {
  const p = await deriveDammV2PoolAddress(dammCfg, a, b)
  const info = await rpc.getAccountInfo(p, { encoding: 'base64' }).send()
  if (info.value) { dammPool = p; break }
}
record('damm-pool', { dammPool: String(dammPool) })
if (migSig) {
  const tx = await rpc.getTransaction(migSig, { maxSupportedTransactionVersion: 0, encoding: 'jsonParsed' }).send()
  record('migration-token-balances', { pre: tx.meta.preTokenBalances, post: tx.meta.postTokenBalances })
}

// post-graduation sell quote via DAMM v2 SDK (real quote, no trade executed)
try {
  const cpAmm = new CpAmm(rpc)
  const poolState = await cpAmm.fetchPoolState(address(String(dammPool)))
  const slot = await rpc.getSlot().send()
  const blockTime = await rpc.getBlockTime(slot).send()
  const quotes = []
  for (const kinv of [100, 1000, 5000, 10000]) {
    const q = cpAmm.getQuote({
      inAmount: BigInt(kinv) * 1_000_000n, inputTokenMint: W.baseMint.address, slippage: 1,
      poolState, currentTime: BigInt(blockTime), currentSlot: slot,
      tokenADecimal: poolState.tokenAMint === W.baseMint.address ? 6 : 9,
      tokenBDecimal: poolState.tokenBMint === W.baseMint.address ? 6 : 9,
    })
    const spotSol = kinv * MIG_PRICE
    quotes.push({ sellKinv: kinv, quotedOutSol: sol(q.swapOutAmount), spotValueSol: spotSol, impactPct: (1 - sol(q.swapOutAmount) / spotSol) * 100, priceImpact: String(q.priceImpact), totalFeeLamports: q.totalFee.toString() })
  }
  record('damm-sell-quotes', { quotes, tokenAMint: poolState.tokenAMint, tokenBMint: poolState.tokenBMint })
} catch (e) { record('damm-sell-quotes', { result: 'FAILED', error: String(e.message || e).slice(0, 600) }) }

// withdraw migration fee + pay installer
const fcBefore = await balance(W.feeClaimer.address)
const instBefore = await balance(W.installer.address)
try {
  const { instructions } = await client.partner.partnerWithdrawMigrationFee({ pool: poolAddress, sender: W.feeClaimer })
  const sig = await send(instructions, W.feeClaimer)
  const fcAfter = await balance(W.feeClaimer.address)
  record('withdraw-migration-fee', { tx: explorer(sig), receivedNetSol: sol(fcAfter - fcBefore), expectedGrossSol: sol(installerAllocationLamports(threshold)) })
  const installerAmt = installerAllocationLamports(threshold)
  const paySig = await send([getTransferSolInstruction({ source: W.feeClaimer, destination: W.installer.address, amount: installerAmt })], W.feeClaimer)
  record('pay-installer', { amountSol: sol(installerAmt), installerBalanceBeforeSol: sol(instBefore), installerBalanceAfterSol: sol(await balance(W.installer.address)), tx: explorer(paySig) })
} catch (e) { record('withdraw-migration-fee', { result: 'FAILED', error: String(e.message || e).slice(0, 600) }) }

// household registry + power credits, AFTER migration (no transfer-hook reliance)
const reg = new HouseholdRegistry('compound-001-devnet-rehearsal')
HOUSEHOLDS.forEach((n, i) => reg.addHousehold(W[n].address, `Household ${i + 1}`, 50)) // simulated kWh each
const redeemExpiresAt = redeemExpiry()
const sigOk = await signRedeem(W.household1, reg.campaignId, 12.5, 'redeem-1', redeemExpiresAt)
const r1 = reg.redeem({ wallet: W.household1.address, kwh: 12.5, nonce: 'redeem-1', signature: sigOk, expiresAt: redeemExpiresAt })
const sigSup = await signRedeem(W.supporter1, reg.campaignId, 5, 'redeem-2', redeemExpiresAt)
const r2 = reg.redeem({ wallet: W.supporter1.address, kwh: 5, nonce: 'redeem-2', signature: sigSup, expiresAt: redeemExpiresAt })
const r3 = reg.redeem({ wallet: W.household1.address, kwh: 12.5, nonce: 'redeem-1', signature: sigOk, expiresAt: redeemExpiresAt })
record('registry-demo', { verifiedRedeem: r1, unverifiedSupporterRedeem: r2, replayRedeem: r3, snapshot: reg.snapshot() })

log('creator balance end SOL', sol(await balance(W.creator.address)))
log('DONE')
save()
