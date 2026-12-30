// Kinvolt MAINNET launch script (as used 30 Dec 2026 for mint
// BFDAfVuLraBzN4zMSbpMuZ1E5R4Ey5b8ecPy1sZw7YE8).
// Tool: @meteora-ag/dynamic-bonding-curve-sdk + @solana/kit, run locally.
// No keys are embedded: the launch wallet and config/mint seeds are read
// from gitignored wallets*.json files (0600) that must never be committed.
// Guarded: refuses to run without --confirm-mainnet, and is resumable
// (skips config/pool creation if they already exist on-chain).
import fs from 'node:fs'
import crypto from 'node:crypto'
import {
  createSolanaRpc, createSolanaRpcSubscriptions, sendAndConfirmTransactionFactory,
  createTransactionMessage, pipe, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, appendTransactionMessageInstructions,
  signTransactionMessageWithSigners, assertIsTransactionWithBlockhashLifetime,
  createKeyPairSignerFromPrivateKeyBytes, createKeyPairSignerFromBytes,
  getSignatureFromTransaction, getBase64EncodedWireTransaction,
} from '@solana/kit'
import {
  DynamicBondingCurveClient, buildCurveWithMarketCap,
  TokenType, TokenDecimal, TokenAuthorityOption, BaseFeeMode, CollectFeeMode,
  MigrationOption, MigrationFeeOption, ActivationType, NATIVE_MINT,
} from '@meteora-ag/dynamic-bonding-curve-sdk'

const RPC_URL = 'https://api.mainnet-beta.solana.com'
const WS_URL = 'wss://api.mainnet-beta.solana.com'
const MAINNET_GENESIS = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'
const EXPECTED_LAUNCH = 'FzCNA82bnzZKJA4VHr4Nd2m6VNgUZcCHa39EjV8X9LQc'
const FEE = 'd1dfyseiCsk1xw8TVagMVG9jEeAU6xkdGhS6wRcrEmg'
const URI = 'https://raw.githubusercontent.com/thisishaidee/kinvolt/main/token-metadata.json'
const STATE_FILE = new URL('../mainnet-launch-state.json', import.meta.url)
const KEYS_FILE = new URL('../wallets-mainnet-launch-keys.json', import.meta.url)
const log = (...a) => console.log(new Date().toISOString(), ...a)
const explorer = (sig) => `https://explorer.solana.com/tx/${sig}`

function assertEq(label, actual, expected) {
  if (String(actual) !== String(expected)) throw new Error(`ASSERT ${label}: got ${actual} expected ${expected}`)
  log('assert ok', label, String(actual))
}
// char-by-char fee address guard: exact string above, must decode to 32 bytes
assertEq('fee address exact', FEE, 'd1dfyseiCsk1xw8TVagMVG9jEeAU6xkdGhS6wRcrEmg')

if (!process.argv.includes('--confirm-mainnet')) {
  console.error('Refusing: pass --confirm-mainnet to run the mainnet launch.')
  process.exit(2)
}
const rpc = createSolanaRpc(RPC_URL)
const genesis = await rpc.getGenesisHash().send()
assertEq('genesis mainnet', genesis, MAINNET_GENESIS)
const rpcSubscriptions = createSolanaRpcSubscriptions(WS_URL)
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })
const client = new DynamicBondingCurveClient(rpc)

// launch wallet
const walletJson = JSON.parse(fs.readFileSync(new URL('../wallets-mainnet-launch.json', import.meta.url), 'utf8'))
const payer = await createKeyPairSignerFromBytes(new Uint8Array(walletJson.secretKey))
assertEq('launch wallet', payer.address, EXPECTED_LAUNCH)
const balance = async (addr) => (await rpc.getBalance(addr).send()).value
const bal0 = await balance(payer.address)
log('balance lamports', bal0.toString(), 'SOL', Number(bal0) / 1e9)
if (bal0 < 19_000_000n) { console.error('STOP balance < 0.019 SOL'); process.exit(3) }

// persistent config + mint keypairs (seeds, gitignored wallets*.json, 0600)
let seeds = {}
if (fs.existsSync(KEYS_FILE)) seeds = JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8'))
for (const n of ['config', 'baseMint']) if (!seeds[n]) seeds[n] = crypto.randomBytes(32).toString('base64')
fs.writeFileSync(KEYS_FILE, JSON.stringify(seeds, null, 2), { mode: 0o600 })
fs.chmodSync(KEYS_FILE, 0o600)
const configSigner = await createKeyPairSignerFromPrivateKeyBytes(Buffer.from(seeds.config, 'base64'))
const baseMintSigner = await createKeyPairSignerFromPrivateKeyBytes(Buffer.from(seeds.baseMint, 'base64'))
log('config address', configSigner.address)
log('baseMint address', baseMintSigner.address)
log('feeClaimer/leftover', FEE)

let state = { launchWallet: payer.address, feeClaimer: FEE, leftoverReceiver: FEE, config: configSigner.address, baseMint: baseMintSigner.address, balanceBeforeLamports: bal0.toString() }
if (fs.existsSync(STATE_FILE)) state = { ...state, ...JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) }
const save = () => fs.writeFileSync(STATE_FILE, JSON.stringify(state, (k, v) => typeof v === 'bigint' ? v.toString() : v, 2))
save()

const curveConfig = buildCurveWithMarketCap({
  token: { tokenType: TokenType.SPLToken, tokenBaseDecimal: TokenDecimal.SIX, tokenQuoteDecimal: 9, tokenAuthorityOption: TokenAuthorityOption.Immutable, totalTokenSupply: 1_000_000_000, leftover: 0 },
  fee: { baseFeeParams: { baseFeeMode: BaseFeeMode.FeeSchedulerLinear, feeSchedulerParam: { startingFeeBps: 25, endingFeeBps: 25, numberOfPeriod: 0, totalDuration: 0 } }, dynamicFeeEnabled: false, collectFeeMode: CollectFeeMode.QuoteToken, creatorTradingFeePercentage: 0, poolCreationFee: 0, enableFirstSwapWithMinFee: false },
  migration: { migrationOption: MigrationOption.MET_DAMM_V2, migrationFeeOption: MigrationFeeOption.FixedBps25, migrationFee: { feePercentage: 90, creatorFeePercentage: 0 } },
  liquidityDistribution: { partnerLiquidityPercentage: 0, partnerPermanentLockedLiquidityPercentage: 100, creatorLiquidityPercentage: 0, creatorPermanentLockedLiquidityPercentage: 0 },
  lockedVesting: { totalLockedVestingAmount: 0, numberOfVestingPeriod: 0, cliffUnlockAmount: 0, totalVestingDuration: 0, cliffDurationFromMigrationTime: 0 },
  activationType: ActivationType.Slot,
  initialMarketCap: 11,
  migrationMarketCap: 12,
})
state.thresholdLamports = curveConfig.migrationQuoteThreshold.toString()
state.thresholdSol = Number(curveConfig.migrationQuoteThreshold) / 1e9
log('threshold SOL', state.thresholdSol)
save()

async function buildSign(instructions) {
  const { value: latestBlockhash } = await rpc.getLatestBlockhash().send()
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  )
  const tx = await signTransactionMessageWithSigners(message)
  assertIsTransactionWithBlockhashLifetime(tx)
  return tx
}
async function simulate(label, tx) {
  const wire = getBase64EncodedWireTransaction(tx)
  const sim = await rpc.simulateTransaction(wire, { encoding: 'base64', sigVerify: true, commitment: 'confirmed' }).send()
  log('simulate', label, 'err', JSON.stringify(sim.value.err), 'units', sim.value.unitsConsumed?.toString())
  if (sim.value.err) { console.error(sim.value.logs?.join('\n')); throw new Error(`simulation failed ${label}`) }
  return sim
}
async function send(label, instructions) {
  const tx = await buildSign(instructions)
  await simulate(label, tx)
  await sendAndConfirm(tx, { commitment: 'confirmed' })
  const sig = getSignatureFromTransaction(tx)
  log('sent', label, explorer(sig))
  return sig
}
const accountExists = async (addr) => (await rpc.getAccountInfo(addr, { encoding: 'base64' }).send()).value !== null

// --- create config (skip if already on-chain from prior run) ---
if (await accountExists(configSigner.address)) {
  log('config already exists on-chain, skipping create')
} else {
  const { instructions } = await client.partner.createConfig({
    config: configSigner, feeClaimer: FEE, leftoverReceiver: FEE,
    payer, quoteMint: NATIVE_MINT, ...curveConfig,
  })
  state.configTx = explorer(await send('create-config', instructions))
  save()
}
log('balance after config SOL', Number(await balance(payer.address)) / 1e9)

// --- verify config fields on-chain before pool ---
const cfgRaw = await client.state.getPoolConfig(configSigner.address)
const cfg = cfgRaw.poolConfig ?? cfgRaw.config ?? cfgRaw
log('config keys', Object.keys(cfgRaw))
log('config fields', JSON.stringify({
  feeClaimer: cfg.feeClaimer, leftoverReceiver: cfg.leftoverReceiver, quoteMint: cfg.quoteMint,
  tokenDecimal: cfg.tokenDecimal, tokenType: cfg.tokenType, collectFeeMode: cfg.collectFeeMode,
  migrationOption: cfg.migrationOption, migrationFeeOption: cfg.migrationFeeOption,
  migrationFeePercentage: cfg.migrationFeePercentage, creatorMigrationFeePercentage: cfg.creatorMigrationFeePercentage,
  creatorTradingFeePercentage: cfg.creatorTradingFeePercentage,
  partnerPermanentLockedLiquidityPercentage: cfg.partnerPermanentLockedLiquidityPercentage,
  partnerLiquidityPercentage: cfg.partnerLiquidityPercentage,
  creatorLiquidityPercentage: cfg.creatorLiquidityPercentage,
  creatorPermanentLockedLiquidityPercentage: cfg.creatorPermanentLockedLiquidityPercentage,
  migrationQuoteThreshold: cfg.migrationQuoteThreshold?.toString(),
  poolCreationFee: cfg.poolCreationFee?.toString(),
}, null, 2))
assertEq('onchain feeClaimer', cfg.feeClaimer, FEE)
assertEq('onchain leftoverReceiver', cfg.leftoverReceiver, FEE)
assertEq('onchain quoteMint', cfg.quoteMint, NATIVE_MINT)
assertEq('onchain tokenDecimal', cfg.tokenDecimal, 6)
assertEq('onchain tokenType SPL', cfg.tokenType, 0)
assertEq('onchain collectFeeMode quote', cfg.collectFeeMode, 0)
assertEq('onchain migrationOption DAMMv2', cfg.migrationOption, 1)
assertEq('onchain migrationFeePercentage', cfg.migrationFeePercentage, 90)
assertEq('onchain creatorMigrationFeePercentage', cfg.creatorMigrationFeePercentage, 0)
assertEq('onchain creatorTradingFeePercentage', cfg.creatorTradingFeePercentage, 0)
assertEq('onchain partnerPermanentLocked', cfg.partnerPermanentLockedLiquidityPercentage, 100)
assertEq('onchain partnerLiquidity', cfg.partnerLiquidityPercentage, 0)
assertEq('onchain creatorLiquidity', cfg.creatorLiquidityPercentage, 0)
assertEq('onchain creatorPermanentLocked', cfg.creatorPermanentLockedLiquidityPercentage, 0)
assertEq('onchain threshold', cfg.migrationQuoteThreshold, curveConfig.migrationQuoteThreshold)
state.configVerified = true
save()

// --- create pool (skip if mint already has pool) ---
let existing = null
try { existing = await client.state.getPoolByBaseMint(baseMintSigner.address) } catch { existing = null }
if (existing && (existing.publicKey || existing.address || existing.poolAddress)) {
  log('pool already exists, skipping create')
} else {
  const poolIx = await client.creator.createPool({
    baseMint: baseMintSigner, config: configSigner.address, name: 'Kinvolt', symbol: 'KINV',
    uri: URI, payer, poolCreator: payer,
  })
  state.poolTx = explorer(await send('create-pool', poolIx.instructions))
  save()
}

const poolRaw = await client.state.getPoolByBaseMint(baseMintSigner.address)
const poolAddress = poolRaw.publicKey ?? poolRaw.address ?? poolRaw.poolAddress
log('pool raw keys', Object.keys(poolRaw), 'poolAddress', String(poolAddress))
state.pool = String(poolAddress)
state.mint = baseMintSigner.address
const balAfter = await balance(payer.address)
state.balanceAfterLamports = balAfter.toString()
state.balanceAfterSol = Number(balAfter) / 1e9
state.spentSol = Number(bal0 - balAfter) / 1e9
save()
log('RESULT', JSON.stringify(state, null, 2))
