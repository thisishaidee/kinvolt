// Kinvolt devnet spike — Meteora DBC transaction-chain proof. Devnet only.
import fs from 'node:fs'
import crypto from 'node:crypto'
import {
  createSolanaRpc, createSolanaRpcSubscriptions, sendAndConfirmTransactionFactory,
  createTransactionMessage, pipe, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, appendTransactionMessageInstructions,
  signTransactionMessageWithSigners, assertIsTransactionWithBlockhashLifetime,
  createKeyPairSignerFromPrivateKeyBytes, getSignatureFromTransaction,
  setTransactionMessageComputeUnitLimit,
} from '@solana/kit'
import { getTransferSolInstruction } from '@solana-program/system'
import {
  DynamicBondingCurveClient, buildCurveWithCustomSqrtPrices, createSqrtPrices,
  TokenType, TokenDecimal, TokenAuthorityOption, BaseFeeMode, CollectFeeMode,
  MigrationOption, MigrationFeeOption, ActivationType, NATIVE_MINT, getCurrentPoint,
} from '@meteora-ag/dynamic-bonding-curve-sdk'

import { assertDevnetEndpoint, assertDevnetRpc, rpcEndpointFromEnv, wsEndpointFromRpc } from './devnet-guard.mjs'
import { TOKEN_METADATA_URI } from './token-metadata.mjs'
import { installerAllocationLamports } from './accounting.mjs'
import { guardCompletedState } from './state-guard.mjs'
import { expectedFailureResult, isPoolIncompleteError } from './expected-failure.mjs'

// Refuse to overwrite the completed recorded run (state.json ends at
// pay-installer). A deliberate new run must pass --force-new-run and writes
// a timestamped state file instead. Checked before any network/wallet work.
const { stateFile: STATE_FILE } = guardCompletedState({
  completedFile: new URL('../state.json', import.meta.url),
  baseName: 'state',
  completionStep: 'pay-installer',
})

const RPC = assertDevnetEndpoint(rpcEndpointFromEnv())
const rpc = createSolanaRpc(RPC)
await assertDevnetRpc(rpc, RPC)
const rpcSubscriptions = createSolanaRpcSubscriptions(wsEndpointFromRpc(RPC))
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })
const client = new DynamicBondingCurveClient(rpc)
const SOL = 1_000_000_000n
const log = (...a) => console.log(new Date().toISOString(), ...a)
const explorer = (sig) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`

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

// --- wallets (devnet only, seeds in gitignored wallets.json) ---
const WALLET_FILE = new URL('../wallets.json', import.meta.url)
const NAMES = ['creator', 'feeClaimer', 'household1', 'household2', 'supporter', 'installer', 'config', 'baseMint']
let seeds = {}
if (fs.existsSync(WALLET_FILE)) seeds = JSON.parse(fs.readFileSync(WALLET_FILE, 'utf8'))
for (const n of NAMES) if (!seeds[n]) seeds[n] = crypto.randomBytes(32).toString('base64')
fs.writeFileSync(WALLET_FILE, JSON.stringify(seeds, null, 2), { mode: 0o600 })
fs.chmodSync(WALLET_FILE, 0o600) // owner read/write only, even if the file already existed
const W = {}
for (const n of NAMES) W[n] = await createKeyPairSignerFromPrivateKeyBytes(Buffer.from(seeds[n], 'base64'))
for (const n of NAMES) log('wallet', n, W[n].address)

const balance = async (addr) => (await rpc.getBalance(addr).send()).value
async function airdrop(name, sol) {
  const before = await balance(W[name].address)
  if (before >= BigInt(Math.floor(sol * 1e9))) { log('airdrop skip', name, Number(before) / 1e9, 'SOL'); return }
  for (const amt of [sol, 1, 0.5]) {
    try {
      const sig = await rpc.requestAirdrop(W[name].address, BigInt(Math.floor(amt * 1e9))).send()
      for (let i = 0; i < 30; i++) {
        const st = await rpc.getSignatureStatuses([sig]).send()
        if (st.value[0]?.confirmationStatus === 'confirmed' || st.value[0]?.confirmationStatus === 'finalized') break
        await new Promise(r => setTimeout(r, 2000))
      }
      log('airdrop', name, amt, 'SOL', explorer(sig), 'balance', Number(await balance(W[name].address)) / 1e9)
      return
    } catch (e) { log('airdrop FAIL', name, amt, e.message?.slice(0, 300)) }
  }
  throw new Error(`airdrop failed for ${name}`)
}

const state = { wallets: Object.fromEntries(NAMES.map(n => [n, W[n].address])), steps: [] }
const record = (step, data) => { state.steps.push({ step, ...data }); log('STEP', step, JSON.stringify(data)); fs.writeFileSync(STATE_FILE, JSON.stringify(state, (k, v) => typeof v === 'bigint' ? v.toString() : v, 2)) }

// --- fund ---
// funding: public RPC faucet closed (410); 0.1 SOL drips via 0tx.io to creator+feeClaimer.
// Consolidate most to creator, distribute small amounts to households.
if (process.env.RESUME !== '1' && (await balance(W.creator.address)) < 150_000_000n && (await balance(W.feeClaimer.address)) > 50_000_000n) {
  const sig = await send([getTransferSolInstruction({ source: W.feeClaimer, destination: W.creator.address, amount: 70_000_000n })], W.feeClaimer)
  record('fund-consolidate', { tx: explorer(sig) })
}
for (const n of process.env.RESUME === '1' ? [] : ['household1','household2','supporter']) {
  if ((await balance(W[n].address)) < 25_000_000n) {
    const sig = await send([getTransferSolInstruction({ source: W.creator, destination: W[n].address, amount: 30_000_000n })], W.creator)
    record('fund-' + n, { tx: explorer(sig) })
  }
}
for (const n of NAMES) log('balance', n, Number(await balance(W[n].address)) / 1e9)

// --- config: +1% curve, 90% migration fee, creator share 0, DAMM v2 ---
const START_PRICE = 0.00001, MIG_PRICE = 0.0000101 // SOL per token, +1%
const sqrtPrices = createSqrtPrices([START_PRICE, MIG_PRICE], TokenDecimal.SIX, TokenDecimal.NINE)
const curveConfig = buildCurveWithCustomSqrtPrices({
  token: { tokenType: TokenType.SPLToken, tokenBaseDecimal: TokenDecimal.SIX, tokenQuoteDecimal: 9, tokenAuthorityOption: TokenAuthorityOption.Immutable, totalTokenSupply: 10000, leftover: 0 },
  fee: { baseFeeParams: { baseFeeMode: BaseFeeMode.FeeSchedulerLinear, feeSchedulerParam: { startingFeeBps: 25, endingFeeBps: 25, numberOfPeriod: 0, totalDuration: 0 } }, dynamicFeeEnabled: false, collectFeeMode: CollectFeeMode.QuoteToken, creatorTradingFeePercentage: 0, poolCreationFee: 0, enableFirstSwapWithMinFee: false },
  migration: { migrationOption: MigrationOption.MET_DAMM_V2, migrationFeeOption: MigrationFeeOption.FixedBps100, migrationFee: { feePercentage: 90, creatorFeePercentage: 0 } },
  liquidityDistribution: { partnerLiquidityPercentage: 0, partnerPermanentLockedLiquidityPercentage: 100, creatorLiquidityPercentage: 0, creatorPermanentLockedLiquidityPercentage: 0 },
  lockedVesting: { totalLockedVestingAmount: 0, numberOfVestingPeriod: 0, cliffUnlockAmount: 0, totalVestingDuration: 0, cliffDurationFromMigrationTime: 0 },
  activationType: ActivationType.Timestamp, sqrtPrices,
})
record('curve-built', { thresholdLamports: curveConfig.migrationQuoteThreshold.toString(), thresholdSol: Number(curveConfig.migrationQuoteThreshold) / 1e9, startPrice: START_PRICE, migrationPrice: MIG_PRICE })

let poolAddress
const existing = await client.state.getPoolByBaseMint(W.baseMint.address).catch(() => null)
if (existing) { poolAddress = existing.poolState ? undefined : undefined; log('existing pool found', JSON.stringify(existing, (k, v) => typeof v === 'bigint' ? v.toString() : v).slice(0, 500)) }

if (!existing) {
  const { instructions } = await client.partner.createConfig({
    config: W.config, feeClaimer: W.feeClaimer.address, leftoverReceiver: W.feeClaimer.address,
    payer: W.creator, quoteMint: NATIVE_MINT, ...curveConfig,
  })
  const sig = await send(instructions, W.creator)
  record('create-config', { config: W.config.address, tx: explorer(sig) })

  const poolIx = await client.creator.createPool({
    baseMint: W.baseMint, config: W.config.address, name: 'Kinvolt', symbol: 'KINV',
    uri: TOKEN_METADATA_URI, payer: W.creator, poolCreator: W.creator,
  })
  const sig2 = await send(poolIx.instructions, W.creator)
  record('create-pool', { baseMint: W.baseMint.address, tx: explorer(sig2) })
}
const poolState0 = await client.state.getPoolByBaseMint(W.baseMint.address)
poolAddress = poolState0.publicKey ?? poolState0.address ?? poolState0.poolAddress
log('poolState keys', Object.keys(poolState0), 'poolAddress', poolAddress)
record('pool', { pool: String(poolAddress), baseMint: W.baseMint.address, config: W.config.address })

async function poolInfo(label) {
  const p = await client.state.getPool(poolAddress)
  const ps = p.poolState ?? p
  const info = { label, quoteReserveLamports: String(ps.quoteReserve), quoteReserveSol: Number(ps.quoteReserve) / 1e9, baseReserve: String(ps.baseReserve), sqrtPrice: String(ps.sqrtPrice), isMigrated: ps.isMigrated }
  record('pool-info', info); return ps
}
await poolInfo('initial')

async function swap(who, amountIn, swapBaseForQuote, label) {
  const p = await client.state.getPool(poolAddress)
  const cfg = await client.state.getPoolConfig((p.poolState ?? p).config)
  const currentPoint = await getCurrentPoint(rpc, cfg.activationType)
  const quote = client.pool.swapQuote({ virtualPool: p, config: cfg, swapBaseForQuote, amountIn, slippageBps: 100, currentPoint })
  log('quote', label, 'in', amountIn.toString(), 'out', quote.outputAmount.toString(), 'fee', quote.tradingFee.toString(), 'actualIn', quote.actualInputAmount.toString())
  const { instructions } = await client.pool.swap({ owner: W[who], amountIn, minimumAmountOut: quote.minimumAmountOut, swapBaseForQuote, pool: poolAddress, referralTokenAccount: null })
  const sig = await send(instructions, W[who])
  record(label, { who, amountIn: amountIn.toString(), quotedOut: quote.outputAmount.toString(), tradingFee: quote.tradingFee.toString(), tx: explorer(sig) })
  await poolInfo(label + '-after')
  return quote
}

const RESUME = process.env.RESUME === '1'
if (!RESUME) {
const q1 = await swap('household1', 20_000_000n, false, 'buy-household1-0.02SOL')
await swap('household2', 20_000_000n, false, 'buy-household2-0.02SOL')
await swap('supporter', 10_000_000n, false, 'buy-supporter-0.01SOL')
await swap('household1', q1.outputAmount / 2n, true, 'sellback-household1-half')

// migration fee withdrawal before graduation — must fail
try {
  const { instructions } = await client.partner.partnerWithdrawMigrationFee({ pool: poolAddress, sender: W.feeClaimer })
  const sig = await send(instructions, W.feeClaimer)
  record('withdraw-before-graduation', { result: 'UNEXPECTED SUCCESS', tx: explorer(sig) })
} catch (e) {
  record('withdraw-before-graduation', { result: expectedFailureResult(e, isPoolIncompleteError, 'PoolIsIncompleted'), error: String(e.message || e).slice(0, 600) })
}

} // end !RESUME
// graduation: top up reserve to threshold
const ps = await poolInfo('pre-graduation')
const threshold = curveConfig.migrationQuoteThreshold
const needNet = threshold - ps.quoteReserve
log('need net lamports', needNet.toString())
if (needNet > 0n) {
  const gross = (needNet * 10000n + 9974n) / 9975n // exact gross-up for 0.25% fee, no overshoot
  const bal = await balance(W.creator.address)
  log('creator balance', Number(bal) / 1e9, 'gross needed', Number(gross) / 1e9)
  if (bal < gross + 10_000_000n) log('WARNING creator balance may be insufficient for topup+fees')
  await swap('creator', gross, false, 'buy-creator-topup-to-threshold')
}
await poolInfo('post-topup')

// migrate to DAMM v2
try {
  const mig = await client.migration.migrateToDammV2({ payer: W.creator, pool: poolAddress })
  const sig = await send(mig.instructions, W.creator, 600_000)
  record('migrate-damm-v2', { tx: explorer(sig), firstPositionNft: mig.firstPositionNftKeypair.address, secondPositionNft: mig.secondPositionNftKeypair.address })
} catch (e) { record('migrate-damm-v2', { result: 'FAILED', error: String(e.message || e).slice(0, 800) }) }
await poolInfo('post-migration')

// withdraw migration fee as feeClaimer, then pay installer 90% of threshold
const fcBefore = await balance(W.feeClaimer.address)
try {
  const { instructions } = await client.partner.partnerWithdrawMigrationFee({ pool: poolAddress, sender: W.feeClaimer })
  const sig = await send(instructions, W.feeClaimer)
  const fcAfter = await balance(W.feeClaimer.address)
  record('withdraw-migration-fee', { tx: explorer(sig), feeClaimerBeforeSol: Number(fcBefore) / 1e9, feeClaimerAfterSol: Number(fcAfter) / 1e9, receivedSol: Number(fcAfter - fcBefore) / 1e9 })
  const installerAmt = installerAllocationLamports(threshold)
  const paySig = await send([getTransferSolInstruction({ source: W.feeClaimer, destination: W.installer.address, amount: installerAmt })], W.feeClaimer)
  record('pay-installer', { amountSol: Number(installerAmt) / 1e9, installer: W.installer.address, installerBalanceSol: Number(await balance(W.installer.address)) / 1e9, tx: explorer(paySig) })
} catch (e) { record('withdraw-migration-fee', { result: 'FAILED', error: String(e.message || e).slice(0, 800) }) }

log('DONE')
