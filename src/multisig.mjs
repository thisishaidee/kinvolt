// Kinvolt RESULTS3: real Squads 2-of-3 multisig as DBC fee_claimer +
// on-chain anchored registry snapshot/receipts (Memo program). Devnet only.
import fs from 'node:fs'
import crypto from 'node:crypto'
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction, TransactionMessage } from '@solana/web3.js'
import * as multisig from '@sqds/multisig'
import {
  createSolanaRpc, createSolanaRpcSubscriptions, sendAndConfirmTransactionFactory,
  createTransactionMessage, pipe, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, appendTransactionMessageInstructions,
  signTransactionMessageWithSigners, assertIsTransactionWithBlockhashLifetime,
  createKeyPairSignerFromPrivateKeyBytes, getSignatureFromTransaction,
  setTransactionMessageComputeUnitLimit, createNoopSigner,
} from '@solana/kit'
import { getTransferSolInstruction } from '@solana-program/system'
import {
  DynamicBondingCurveClient, buildCurveWithCustomSqrtPrices, createSqrtPrices,
  TokenType, TokenDecimal, TokenAuthorityOption, BaseFeeMode, CollectFeeMode,
  MigrationOption, MigrationFeeOption, ActivationType, NATIVE_MINT, getCurrentPoint,
} from '@meteora-ag/dynamic-bonding-curve-sdk'
import { HouseholdRegistry, signRedeem, redeemExpiry } from './registry.mjs'
import { allocateHouseholdCredits } from './allocation.mjs'
import { assertDevnetEndpoint, assertDevnetRpc, rpcEndpointFromEnv, wsEndpointFromRpc } from './devnet-guard.mjs'
import { TOKEN_METADATA_URI } from './token-metadata.mjs'
import { installerAllocationLamports } from './accounting.mjs'
import { priorExecutionTxFor } from './multisig-state.mjs'
import { expectedFailureResult, isInvalidProposalStatusError } from './expected-failure.mjs'

// Refuse to overwrite the completed recorded run. A deliberate new run must
// pass --force-new-run and writes a timestamped state file instead.
const COMPLETED_STATE_FILE = new URL('../state3.json', import.meta.url)
const forceNewRun = process.argv.includes('--force-new-run')
let priorState = null
if (fs.existsSync(COMPLETED_STATE_FILE)) {
  try { priorState = JSON.parse(fs.readFileSync(COMPLETED_STATE_FILE, 'utf8')) } catch { priorState = null }
}
const priorRunCompleted = Array.isArray(priorState?.steps) &&
  priorState.steps.some((step) => step.step === 'registry-demo')
if (priorRunCompleted && !forceNewRun) {
  console.error('Refusing to rerun: state3.json records a completed multisig run and would be overwritten. Re-run with --force-new-run to write a timestamped state file instead.')
  process.exit(2)
}
const STATE_FILE = priorRunCompleted
  ? new URL(`../state3-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, import.meta.url)
  : COMPLETED_STATE_FILE

const RPC = assertDevnetEndpoint(rpcEndpointFromEnv())
const connection = new Connection(RPC, 'confirmed')
const rpc = createSolanaRpc(RPC)
await assertDevnetRpc(rpc, RPC)
const rpcSubscriptions = createSolanaRpcSubscriptions(wsEndpointFromRpc(RPC))
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })
const client = new DynamicBondingCurveClient(rpc)
const log = (...a) => console.log(new Date().toISOString(), ...a)
const explorer = (sig) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`
const sol = (l) => Number(l) / 1e9
const MEMO_PROGRAM = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')

async function sendKit(instructions, feePayer, cuLimit) {
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send()
  let message = pipe(createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m))
  if (cuLimit) message = setTransactionMessageComputeUnitLimit(cuLimit, message)
  const transaction = await signTransactionMessageWithSigners(message)
  assertIsTransactionWithBlockhashLifetime(transaction)
  await sendAndConfirm(transaction, { commitment: 'confirmed' })
  return getSignatureFromTransaction(transaction)
}

// wallets: reuse existing seeds; new config/mint/createKey in wallets3.json
const w1 = JSON.parse(fs.readFileSync(new URL('../wallets.json', import.meta.url), 'utf8'))
const w2 = JSON.parse(fs.readFileSync(new URL('../wallets2.json', import.meta.url), 'utf8'))
const W3_FILE = new URL('../wallets3.json', import.meta.url)
let seeds = fs.existsSync(W3_FILE) ? JSON.parse(fs.readFileSync(W3_FILE, 'utf8')) : {}
seeds.creator = w1.creator; seeds.feeClaimerOld = w1.feeClaimer; seeds.installer = w1.installer
seeds.household1 = w2.household1; seeds.supporter1 = w2.supporter1
for (const n of ['config', 'baseMint', 'createKey']) if (!seeds[n]) seeds[n] = crypto.randomBytes(32).toString('base64')
fs.writeFileSync(W3_FILE, JSON.stringify(seeds, null, 2), { mode: 0o600 })
fs.chmodSync(W3_FILE, 0o600) // owner read/write only, even if the file already existed
const kit = {}, web3 = {}
for (const n of Object.keys(seeds)) {
  kit[n] = await createKeyPairSignerFromPrivateKeyBytes(Buffer.from(seeds[n], 'base64'))
  web3[n] = Keypair.fromSeed(Buffer.from(seeds[n], 'base64'))
  if (kit[n].address !== web3[n].publicKey.toBase58()) throw new Error(`address mismatch ${n}`)
}
const state = { steps: [] }
const save = () => fs.writeFileSync(STATE_FILE,
  JSON.stringify(state, (k, v) => typeof v === 'bigint' ? v.toString() : v, 2))
const record = (step, data) => { state.steps.push({ step, ...data }); log('STEP', step, JSON.stringify(data)); save() }
const balance = async (addr) => (await rpc.getBalance(addr).send()).value
log('creator balance SOL', sol(await balance(kit.creator.address)))

// ---------- 1. Squads 2-of-3 multisig ----------
const members = ['creator', 'feeClaimerOld', 'household1']
const [multisigPda] = multisig.getMultisigPda({ createKey: web3.createKey.publicKey })
const [vaultPda] = multisig.getVaultPda({ multisigPda, index: 0 })
record('multisig-addresses', {
  multisigPda: multisigPda.toBase58(), vaultPda: vaultPda.toBase58(),
  createKey: web3.createKey.publicKey.toBase58(),
  members: members.map(n => ({ name: n, address: web3[n].publicKey.toBase58() })),
  threshold: 2,
})
const existingMs = await connection.getAccountInfo(multisigPda)
if (!existingMs) {
  const [programConfigPda] = multisig.getProgramConfigPda({})
  const programConfig = await multisig.accounts.ProgramConfig.fromAccountAddress(connection, programConfigPda)
  const sig = await multisig.rpc.multisigCreateV2({
    connection, treasury: programConfig.treasury, createKey: web3.createKey, creator: web3.creator,
    multisigPda, configAuthority: null, threshold: 2,
    members: members.map(n => ({ key: web3[n].publicKey, permissions: multisig.types.Permissions.all() })),
    timeLock: 0, rentCollector: null, memo: 'Kinvolt compound treasury 2-of-3 (devnet demo)',
  })
  record('multisig-create', { tx: explorer(sig) })
} else record('multisig-create', { result: 'already exists, resuming' })
async function fetchMultisig() {
  for (let i = 0; i < 15; i++) {
    try { return await multisig.accounts.Multisig.fromAccountAddress(connection, multisigPda) }
    catch { await new Promise(r => setTimeout(r, 2000)) }
  }
  return multisig.accounts.Multisig.fromAccountAddress(connection, multisigPda)
}

async function retry(label, fn, tries = 8) {
  for (let i = 0; i < tries; i++) {
    try { return await fn() } catch (e) {
      log(label, 'retry', i, String(e.message || e).slice(0, 200))
      await new Promise(r => setTimeout(r, 3000))
      if (i === tries - 1) throw e
    }
  }
}
const msAccount = await fetchMultisig()
record('multisig-state', { threshold: msAccount.threshold, members: msAccount.members.map(m => m.key.toBase58()), transactionIndex: msAccount.transactionIndex.toString() })

// fund household1 for approve tx fees if needed
if ((await balance(kit.household1.address)) < 10_000_000n) {
  const sig = await sendKit([getTransferSolInstruction({ source: kit.creator, destination: kit.household1.address, amount: 20_000_000n })], kit.creator)
  record('fund-household1', { tx: explorer(sig) })
}

// ---------- 2. Small DBC campaign, fee_claimer = vault PDA ----------
const START_PRICE = 0.00001, MIG_PRICE = 0.0000101
const sqrtPrices = createSqrtPrices([START_PRICE, MIG_PRICE], TokenDecimal.SIX, TokenDecimal.NINE)
const curveConfig = buildCurveWithCustomSqrtPrices({
  token: { tokenType: TokenType.SPLToken, tokenBaseDecimal: TokenDecimal.SIX, tokenQuoteDecimal: 9, tokenAuthorityOption: TokenAuthorityOption.Immutable, totalTokenSupply: 22000, leftover: 0 },
  fee: { baseFeeParams: { baseFeeMode: BaseFeeMode.FeeSchedulerLinear, feeSchedulerParam: { startingFeeBps: 25, endingFeeBps: 25, numberOfPeriod: 0, totalDuration: 0 } }, dynamicFeeEnabled: false, collectFeeMode: CollectFeeMode.QuoteToken, creatorTradingFeePercentage: 0, poolCreationFee: 0, enableFirstSwapWithMinFee: false },
  migration: { migrationOption: MigrationOption.MET_DAMM_V2, migrationFeeOption: MigrationFeeOption.FixedBps100, migrationFee: { feePercentage: 90, creatorFeePercentage: 0 } },
  liquidityDistribution: { partnerLiquidityPercentage: 0, partnerPermanentLockedLiquidityPercentage: 100, creatorLiquidityPercentage: 0, creatorPermanentLockedLiquidityPercentage: 0 },
  lockedVesting: { totalLockedVestingAmount: 0, numberOfVestingPeriod: 0, cliffUnlockAmount: 0, totalVestingDuration: 0, cliffDurationFromMigrationTime: 0 },
  activationType: ActivationType.Timestamp, sqrtPrices,
})
const threshold = curveConfig.migrationQuoteThreshold
record('curve-built', { thresholdLamports: threshold.toString(), thresholdSol: sol(threshold), supply: 22000, feeClaimer: vaultPda.toBase58() })

const existingPool = await client.state.getPoolByBaseMint(kit.baseMint.address).catch(() => null)
if (!existingPool) {
  const { instructions } = await client.partner.createConfig({
    config: kit.config, feeClaimer: vaultPda.toBase58(), leftoverReceiver: vaultPda.toBase58(),
    payer: kit.creator, quoteMint: NATIVE_MINT, ...curveConfig,
  })
  record('create-config', { config: kit.config.address, tx: explorer(await sendKit(instructions, kit.creator)) })
  const poolIx = await client.creator.createPool({
    baseMint: kit.baseMint, config: kit.config.address, name: 'Kinvolt', symbol: 'KINV',
    uri: TOKEN_METADATA_URI, payer: kit.creator, poolCreator: kit.creator,
  })
  record('create-pool', { baseMint: kit.baseMint.address, tx: explorer(await sendKit(poolIx.instructions, kit.creator)) })
}
const poolState0 = await client.state.getPoolByBaseMint(kit.baseMint.address)
const poolAddress = poolState0.publicKey ?? poolState0.address ?? poolState0.poolAddress
record('pool', { pool: String(poolAddress), baseMint: kit.baseMint.address, config: kit.config.address })

async function poolReserve() {
  const p = await client.state.getPool(poolAddress)
  return (p.poolState ?? p)
}
async function buy(who, amountIn, label) {
  const p = await client.state.getPool(poolAddress)
  const cfg = await client.state.getPoolConfig((p.poolState ?? p).config)
  const currentPoint = await getCurrentPoint(rpc, cfg.activationType)
  const quote = client.pool.swapQuote({ virtualPool: p, config: cfg, swapBaseForQuote: false, amountIn, slippageBps: 100, currentPoint })
  const { instructions } = await client.pool.swap({ owner: kit[who], amountIn, minimumAmountOut: quote.minimumAmountOut, swapBaseForQuote: false, pool: poolAddress, referralTokenAccount: null })
  const sig = await sendKit(instructions, kit[who])
  record(label, { who, amountInSol: sol(amountIn), quotedOut: quote.outputAmount.toString(), tx: explorer(sig) })
  return quote
}
let ps = await poolReserve()
if (ps.quoteReserve < threshold && !ps.isMigrated) {
  for (const n of ['household1', 'supporter1']) {
    if ((await balance(kit[n].address)) < 30_000_000n) {
      const sig = await sendKit([getTransferSolInstruction({ source: kit.creator, destination: kit[n].address, amount: 50_000_000n })], kit.creator)
      record(`fund-${n}`, { tx: explorer(sig) })
    }
  }
  if (ps.quoteReserve === 0n) {
    await buy('household1', 20_000_000n, 'buy-household1-0.02SOL')
    await buy('supporter1', 20_000_000n, 'buy-supporter1-0.02SOL')
  } else if (ps.quoteReserve < 39_000_000n) {
    await buy('supporter1', 20_000_000n, 'buy-supporter1-0.02SOL')
  }
  ps = await poolReserve()
  if (ps.quoteReserve < threshold) {
    const needNet = threshold - ps.quoteReserve
    const gross = (needNet * 10000n + 9974n) / 9975n
    log('topup gross SOL', sol(gross))
    await buy('creator', gross, 'buy-creator-topup-to-threshold')
  }
}
ps = await poolReserve()
record('reserve-check', { quoteReserveSol: sol(ps.quoteReserve), thresholdSol: sol(threshold), isMigrated: ps.isMigrated })

// migrate
if (!ps.isMigrated) {
  const mig = await client.migration.migrateToDammV2({ payer: kit.creator, pool: poolAddress })
  const sig = await sendKit(mig.instructions, kit.creator, 600_000)
  record('migrate-damm-v2', { tx: explorer(sig), firstPositionNft: mig.firstPositionNftKeypair.address, secondPositionNft: mig.secondPositionNftKeypair.address })
}
ps = await poolReserve()
record('post-migration', { isMigrated: ps.isMigrated, quoteReserveSol: sol(ps.quoteReserve) })

// ---------- 3. Withdraw migration fee THROUGH multisig + pay installer ----------
const installerAmt = installerAllocationLamports(threshold)
const vaultBefore = await balance(vaultPda.toBase58())
const installerBefore = await balance(kit.installer.address)
record('pre-withdraw-balances', { vaultSol: sol(vaultBefore), installerSol: sol(installerBefore), expectedInstallerSol: sol(installerAmt) })

// Build DBC withdraw instruction with sender = vault PDA (fake signer: SDK only needs address)
let withdrawIxs
try {
  const res = await client.partner.partnerWithdrawMigrationFee({ pool: poolAddress, sender: createNoopSigner(vaultPda.toBase58()) })
  withdrawIxs = res.instructions
  record('build-withdraw-ix', { count: withdrawIxs.length, programs: withdrawIxs.map(i => String(i.programAddress)) })
} catch (e) {
  record('build-withdraw-ix', { result: 'FAILED', error: String(e.message || e).slice(0, 800) })
  throw e
}
// Convert kit instructions -> web3 TransactionInstructions
const ROLE = { 0: [false, false], 1: [false, true], 2: [true, false], 3: [true, true] } // readonly, writable, readonlySigner, writableSigner
function toWeb3Ix(ix) {
  return new TransactionInstruction({
    programId: new PublicKey(String(ix.programAddress)),
    keys: (ix.accounts ?? []).map(a => {
      const [isSigner, isWritable] = ROLE[a.role] ?? [false, false]
      return { pubkey: new PublicKey(String(a.address)), isSigner, isWritable }
    }),
    data: Buffer.from(ix.data ?? []),
  })
}
const innerIxs = [
  ...withdrawIxs.map(toWeb3Ix),
  SystemProgram.transfer({ fromPubkey: vaultPda, toPubkey: web3.installer.publicKey, lamports: Number(installerAmt) }),
]
record('inner-ixs', innerIxs.map(ix => ({ program: ix.programId.toBase58(), keys: ix.keys.map(k => ({ k: k.pubkey.toBase58(), s: k.isSigner, w: k.isWritable })) })))

if ((await balance(vaultPda.toBase58())) < 5_000_000n) {
  const sig = await sendKit([getTransferSolInstruction({ source: kit.creator, destination: vaultPda.toBase58(), amount: 10_000_000n })], kit.creator)
  record('fund-vault-for-rent', { tx: explorer(sig), note: 'vault pays ATA rent inside withdraw ix' })
}
const msNow = await fetchMultisig()
let transactionIndex = BigInt(msNow.transactionIndex.toString()) + 1n
const [existingTxPda] = multisig.getTransactionPda({ multisigPda, index: BigInt(msNow.transactionIndex.toString()) })
const resumeVaultTx = msNow.transactionIndex.toString() !== '0' && await connection.getAccountInfo(existingTxPda)
if (resumeVaultTx) transactionIndex = BigInt(msNow.transactionIndex.toString())
const { blockhash } = await connection.getLatestBlockhash()
const innerMessage = new TransactionMessage({ payerKey: vaultPda, recentBlockhash: blockhash, instructions: innerIxs })

const vtSig = resumeVaultTx ? 'resumed-existing' : await multisig.rpc.vaultTransactionCreate({
  connection, feePayer: web3.creator, multisigPda, transactionIndex,
  creator: web3.creator.publicKey, vaultIndex: 0, ephemeralSigners: 0,
  transactionMessage: innerMessage, memo: 'Kinvolt: withdraw migration fee + pay installer (devnet)',
})
record('vault-transaction-create', { transactionIndex: transactionIndex.toString(), tx: explorer(vtSig) })

const [proposalPda] = multisig.getProposalPda({ multisigPda, transactionIndex })
const propSig = await connection.getAccountInfo(proposalPda) ? 'resumed-existing'
  : await retry('proposalCreate', () => multisig.rpc.proposalCreate({
      connection, feePayer: web3.creator, creator: web3.creator, multisigPda, transactionIndex, isDraft: false,
    }))
record('proposal-create', { tx: explorer(propSig) })

async function alreadyApproved(memberAddr) {
  const prop = await multisig.accounts.Proposal.fromAccountAddress(connection, proposalPda).catch(() => null)
  return prop && prop.approved.map(k => k.toBase58()).includes(memberAddr)
}
const propState = await multisig.accounts.Proposal.fromAccountAddress(connection, proposalPda).catch(() => null)
const alreadyExecuted = propState && propState.status.__kind === 'Executed'
const priorExecutionTx = priorExecutionTxFor(priorState, transactionIndex, proposalPda.toBase58())
if (alreadyExecuted) {
  record('vault-transaction-execute', {
    transactionIndex: transactionIndex.toString(), proposalPda: proposalPda.toBase58(),
    result: 'EXECUTED in prior run',
    ...(priorExecutionTx ? { tx: priorExecutionTx } : {}),
    installerBeforeSol: sol(installerBefore), installerAfterSol: sol(await balance(kit.installer.address)),
    installerReceivedSol: sol((await balance(kit.installer.address)) - installerBefore),
    expectedInstallerSol: sol(installerAmt), vaultAfterSol: sol(await balance(vaultPda.toBase58())),
    approvals: propState.approved.map(k => k.toBase58()),
    note: 'execute-with-1-approval was proven FAILED AS EXPECTED (Invalid proposal status) in the run before execution; clean re-proof below on tx index 2',
  })
} else {
  const approve1 = await retry('proposalApprove1', () => multisig.rpc.proposalApprove({
    connection, feePayer: web3.creator, member: web3.creator, multisigPda, transactionIndex,
    memo: 'Approve installer payment (1 of 2)',
  }))
  record('proposal-approve-1-creator', { tx: explorer(approve1) })
  try {
    const sig = await multisig.rpc.vaultTransactionExecute({
      connection, feePayer: web3.creator, multisigPda, transactionIndex, member: web3.creator.publicKey,
    })
    record('execute-with-1-approval', { result: 'UNEXPECTED SUCCESS', tx: explorer(sig) })
  } catch (e) {
    record('execute-with-1-approval', { result: expectedFailureResult(e, isInvalidProposalStatusError, 'threshold 2 not met'), error: String(e.message || e).slice(0, 500) })
  }
  const approve2 = await retry('proposalApprove2', () => multisig.rpc.proposalApprove({
    connection, feePayer: web3.household1, member: web3.household1, multisigPda, transactionIndex,
    memo: 'Approve installer payment (2 of 2)',
  }))
  record('proposal-approve-2-household1', { tx: explorer(approve2) })
  const execSig = await retry('vaultTransactionExecute', () => multisig.rpc.vaultTransactionExecute({
    connection, feePayer: web3.creator, multisigPda, transactionIndex, member: web3.creator.publicKey,
  }))
  record('vault-transaction-execute', {
    transactionIndex: transactionIndex.toString(), proposalPda: proposalPda.toBase58(),
    tx: explorer(execSig), vaultBeforeSol: sol(vaultBefore), vaultAfterSol: sol(await balance(vaultPda.toBase58())),
    installerBeforeSol: sol(installerBefore), installerAfterSol: sol(await balance(kit.installer.address)),
    installerReceivedSol: sol((await balance(kit.installer.address)) - installerBefore),
    expectedInstallerSol: sol(installerAmt),
  })
}

// Clean threshold proof: second vault tx (0.001 SOL vault -> installer)
const ms2 = await fetchMultisig()
const idx2 = BigInt(ms2.transactionIndex.toString()) + 1n
const [prop2Pda] = multisig.getProposalPda({ multisigPda, transactionIndex: idx2 })
const prop2 = await connection.getAccountInfo(prop2Pda)
if (!prop2) {
  const bh = (await connection.getLatestBlockhash()).blockhash
  const msg2 = new TransactionMessage({ payerKey: vaultPda, recentBlockhash: bh, instructions: [
    SystemProgram.transfer({ fromPubkey: vaultPda, toPubkey: web3.installer.publicKey, lamports: 1_000_000 }),
  ] })
  const vt2 = await retry('vaultTxCreate2', () => multisig.rpc.vaultTransactionCreate({
    connection, feePayer: web3.creator, multisigPda, transactionIndex: idx2,
    creator: web3.creator.publicKey, vaultIndex: 0, ephemeralSigners: 0, transactionMessage: msg2,
    memo: 'Kinvolt threshold proof: 0.001 SOL to installer (devnet)',
  }))
  record('threshold-proof-vault-tx-create', { transactionIndex: idx2.toString(), tx: explorer(vt2) })
  const pc2 = await retry('proposalCreate2', () => multisig.rpc.proposalCreate({
    connection, feePayer: web3.creator, creator: web3.creator, multisigPda, transactionIndex: idx2, isDraft: false,
  }))
  record('threshold-proof-proposal-create', { tx: explorer(pc2) })
  const pa1 = await retry('proposalApprove2-1', () => multisig.rpc.proposalApprove({
    connection, feePayer: web3.creator, member: web3.creator, multisigPda, transactionIndex: idx2, memo: 'Approve (1 of 2)',
  }))
  record('threshold-proof-approve-1', { tx: explorer(pa1) })
  try {
    const sig = await multisig.rpc.vaultTransactionExecute({
      connection, feePayer: web3.creator, multisigPda, transactionIndex: idx2, member: web3.creator.publicKey,
    })
    record('threshold-proof-execute-1-approval', { result: 'UNEXPECTED SUCCESS', tx: explorer(sig) })
  } catch (e) {
    record('threshold-proof-execute-1-approval', { result: expectedFailureResult(e, isInvalidProposalStatusError, '1 of 2 approvals, threshold not met'), error: String(e.message || e).slice(0, 400) })
  }
  const pa2 = await retry('proposalApprove2-2', () => multisig.rpc.proposalApprove({
    connection, feePayer: web3.household1, member: web3.household1, multisigPda, transactionIndex: idx2, memo: 'Approve (2 of 2)',
  }))
  record('threshold-proof-approve-2', { tx: explorer(pa2) })
  const instB2 = await balance(kit.installer.address)
  const ex2 = await retry('vaultTxExecute2', () => multisig.rpc.vaultTransactionExecute({
    connection, feePayer: web3.creator, multisigPda, transactionIndex: idx2, member: web3.creator.publicKey,
  }))
  record('threshold-proof-execute-2-approvals', { tx: explorer(ex2), installerReceivedSol: sol((await balance(kit.installer.address)) - instB2) })
} else record('threshold-proof', { result: 'already done in prior run' })

// ---------- 4. Registry anchored on-chain via Memo ----------
const campaignId = 'compound-001-devnet-multisig'
const reg = new HouseholdRegistry(campaignId)
const householdAddrs = JSON.parse(fs.readFileSync(new URL('../state2.json', import.meta.url), 'utf8')).wallets
const verifiedHouseholds = Array.from({ length: 10 }, (_, i) => ({
  wallet: householdAddrs[`household${i + 1}`],
  label: `Household ${i + 1}`,
}))
const availableCreditPoolKwh = 500
const householdAllocations = allocateHouseholdCredits({
  availableKwh: availableCreditPoolKwh,
  verifiedHouseholds,
})
for (const [i, allocation] of householdAllocations.entries()) {
  reg.addHousehold(allocation.household, verifiedHouseholds[i].label, allocation.creditKwh)
}
const snapshotJson = JSON.stringify(reg.snapshot())
const snapshotHash = crypto.createHash('sha256').update(snapshotJson).digest('hex')
fs.writeFileSync(new URL('../registry-snapshot3.json', import.meta.url), snapshotJson)

async function memoTx(signerKp, text, extraSigners = []) {
  const tx = new Transaction().add(new TransactionInstruction({
    programId: MEMO_PROGRAM,
    keys: [{ pubkey: signerKp.publicKey, isSigner: true, isWritable: false },
           ...extraSigners.map(k => ({ pubkey: k.publicKey, isSigner: true, isWritable: false }))],
    data: Buffer.from(text, 'utf8'),
  }))
  tx.feePayer = signerKp.publicKey
  tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash
  tx.sign(signerKp, ...extraSigners)
  const sig = await connection.sendRawTransaction(tx.serialize())
  for (let i = 0; i < 30; i++) {
    const st = (await connection.getSignatureStatuses([sig])).value[0]
    if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) {
      if (st.err) throw new Error(`memo tx failed: ${JSON.stringify(st.err)}`)
      return sig
    }
    await new Promise(r => setTimeout(r, 2000))
  }
  throw new Error(`memo tx not confirmed: ${sig}`)
}
const anchorSig = await memoTx(web3.creator, `kinvolt-registry-anchor:${campaignId}:sha256:${snapshotHash}:households:${verifiedHouseholds.length}:simulated-kwh-pool:${availableCreditPoolKwh}:equal-allocation-each:${householdAllocations[0].creditKwh}`)
record('registry-anchor-memo', { snapshotSha256: snapshotHash, tx: explorer(anchorSig) })

// verified redeem + on-chain receipt memo co-signed by household
const redeemExpiresAt = redeemExpiry()
const sigOk = await signRedeem(kit.household1, campaignId, 12.5, 'redeem-ms-1', redeemExpiresAt)
const r1 = reg.redeem({ wallet: kit.household1.address, kwh: 12.5, nonce: 'redeem-ms-1', signature: sigOk, expiresAt: redeemExpiresAt })
let receiptSig = null
if (r1.ok) {
  const receipt = { campaignId, wallet: kit.household1.address, kwh: 12.5, nonce: 'redeem-ms-1', remainingKwh: r1.remainingKwh, simulated: true }
  const receiptHash = crypto.createHash('sha256').update(JSON.stringify(receipt)).digest('hex')
  receiptSig = await memoTx(web3.creator, `kinvolt-redeem-receipt:${campaignId}:${kit.household1.address}:12.5kwh-simulated:nonce:redeem-ms-1:sha256:${receiptHash}`, [web3.household1])
  record('redeem-receipt-memo', { receiptSha256: receiptHash, tx: explorer(receiptSig) })
}
const sigSup = await signRedeem(kit.supporter1, campaignId, 5, 'redeem-ms-2', redeemExpiresAt)
const r2 = reg.redeem({ wallet: kit.supporter1.address, kwh: 5, nonce: 'redeem-ms-2', signature: sigSup, expiresAt: redeemExpiresAt })
const r3 = reg.redeem({ wallet: kit.household1.address, kwh: 12.5, nonce: 'redeem-ms-1', signature: sigOk, expiresAt: redeemExpiresAt })
record('registry-demo', { verifiedRedeem: r1, unverifiedSupporterRedeem: r2, replayRedeem: r3 })

log('creator balance end SOL', sol(await balance(kit.creator.address)))
log('DONE')
save()
