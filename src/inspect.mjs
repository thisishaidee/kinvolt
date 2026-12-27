import { createSolanaRpc, address } from '@solana/kit'
import { DynamicBondingCurveClient, deriveDammV2PoolAddress, NATIVE_MINT, DAMM_V2_MIGRATION_FEE_ADDRESS } from '@meteora-ag/dynamic-bonding-curve-sdk'
import { assertDevnetEndpoint, assertDevnetRpc, rpcEndpointFromEnv } from './devnet-guard.mjs'
const RPC = assertDevnetEndpoint(rpcEndpointFromEnv())
const rpc = createSolanaRpc(RPC)
await assertDevnetRpc(rpc, RPC)
const client = new DynamicBondingCurveClient(rpc)
const cfg = await client.state.getPoolConfig(address('FztktP3mYrrvNkmX72gjgRDD6LGQR8xGorrCXBShD1CH'))
console.log('config migrationFee', cfg.migrationFee, 'feeClaimer', cfg.feeClaimer, 'threshold', cfg.migrationQuoteThreshold?.toString(), 'sqrtStartPrice', cfg.sqrtStartPrice?.toString(), 'curve', JSON.stringify(cfg.curve,(k,v)=>typeof v==='bigint'?v.toString():v))
console.log('damm fee addr map', DAMM_V2_MIGRATION_FEE_ADDRESS)
const dammCfg = DAMM_V2_MIGRATION_FEE_ADDRESS[cfg.migrationFeeOption]
console.log('dammConfig', dammCfg)
for (const [a,b] of [[address('NEPjeDVwyDhHTpofpW82ire2JzGBkxssQufE2ZJ1oS9'),NATIVE_MINT],[NATIVE_MINT,address('NEPjeDVwyDhHTpofpW82ire2JzGBkxssQufE2ZJ1oS9')]]) {
  const p = await deriveDammV2PoolAddress(dammCfg, a, b)
  const info = await rpc.getAccountInfo(p,{encoding:'base64'}).send()
  console.log('damm pool candidate', p, 'exists', !!info.value, 'lamports', info.value?.lamports?.toString())
}
const tx = await rpc.getTransaction('4p51d9PZAQmtziQYxdjYmAg1JffhQQX7VrC1gWJs7iVc11AfSHZrY84y7g9F3NYxrBDrtXMS5xPvHe2RBq2jB6xA',{maxSupportedTransactionVersion:0,encoding:'jsonParsed'}).send()
console.log('migration tx token balances pre', JSON.stringify(tx.meta.preTokenBalances))
console.log('migration tx token balances post', JSON.stringify(tx.meta.postTokenBalances))
console.log('logs', tx.meta.logMessages?.slice(-15))
