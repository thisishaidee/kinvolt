import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assertDevnetEndpoint, assertDevnetRpc, wsEndpointFromRpc, DEVNET_GENESIS_HASH } from './devnet-guard.mjs'

test('endpoint guard rejects mainnet and invalid endpoints', () => {
  assert.throws(() => assertDevnetEndpoint('https://api.mainnet-beta.solana.com'), /does not identify as devnet/)
  assert.throws(() => assertDevnetEndpoint('not a url'), /invalid RPC endpoint/)
  assert.equal(assertDevnetEndpoint('https://api.devnet.solana.com'), 'https://api.devnet.solana.com')
})

test('genesis check rejects a devnet-named endpoint on the wrong cluster', async () => {
  const wrong = { getGenesisHash: () => ({ send: async () => 'mainnet-genesis-hash' }) }
  await assert.rejects(() => assertDevnetRpc(wrong, 'https://devnet.example.com'), /not Solana devnet/)
  const right = { getGenesisHash: () => ({ send: async () => DEVNET_GENESIS_HASH }) }
  await assertDevnetRpc(right, 'https://api.devnet.solana.com')
})

test('websocket endpoint derives from configured RPC', () => {
  assert.equal(wsEndpointFromRpc('https://api.devnet.solana.com'), 'wss://api.devnet.solana.com')
  assert.equal(wsEndpointFromRpc('https://devnet.example.com/rpc'), 'wss://devnet.example.com/rpc')
  assert.throws(() => wsEndpointFromRpc('https://api.mainnet-beta.solana.com'), /does not identify as devnet/)
})
