import fs from 'node:fs'
import { createSolanaRpc, createSolanaRpcSubscriptions, sendAndConfirmTransactionFactory, createTransactionMessage, pipe, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash, appendTransactionMessageInstructions, signTransactionMessageWithSigners, assertIsTransactionWithBlockhashLifetime, createKeyPairSignerFromPrivateKeyBytes, getSignatureFromTransaction } from '@solana/kit'
import { getTransferSolInstruction } from '@solana-program/system'
import { assertDevnetEndpoint, assertDevnetRpc, rpcEndpointFromEnv, wsEndpointFromRpc } from './devnet-guard.mjs'
if (!process.argv.includes('--confirm')) {
  console.error('Refusing to run: recover.mjs consolidates devnet wallet balances to the creator wallet. Re-run with --confirm to proceed: node src/recover.mjs --confirm')
  process.exit(2)
}
const RPC = assertDevnetEndpoint(rpcEndpointFromEnv())
const rpc = createSolanaRpc(RPC)
await assertDevnetRpc(rpc, RPC)
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions: createSolanaRpcSubscriptions(wsEndpointFromRpc(RPC)) })
const seeds = JSON.parse(fs.readFileSync(new URL('../wallets.json', import.meta.url), 'utf8'))
const W = {}
for (const n of Object.keys(seeds)) W[n] = await createKeyPairSignerFromPrivateKeyBytes(Buffer.from(seeds[n], 'base64'))
async function send(ix, payer) {
  const { value: bh } = await rpc.getLatestBlockhash().send()
  const msg = pipe(createTransactionMessage({ version: 0 }), m => setTransactionMessageFeePayerSigner(payer, m), m => setTransactionMessageLifetimeUsingBlockhash(bh, m), m => appendTransactionMessageInstructions(ix, m))
  const tx = await signTransactionMessageWithSigners(msg); assertIsTransactionWithBlockhashLifetime(tx)
  await sendAndConfirm(tx, { commitment: 'confirmed' }); return getSignatureFromTransaction(tx)
}
for (const n of ['household1','household2','supporter','feeClaimer']) {
  const bal = (await rpc.getBalance(W[n].address).send()).value
  console.log(n, Number(bal)/1e9)
  const keep = n === 'feeClaimer' ? 5_000_000n : 2_000_000n
  if (bal > keep + 10000n) {
    const sig = await send([getTransferSolInstruction({ source: W[n], destination: W.creator.address, amount: bal - keep })], W[n])
    console.log(' -> creator', sig)
  }
}
console.log('creator', Number((await rpc.getBalance(W.creator.address).send()).value)/1e9)
