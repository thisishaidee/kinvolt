// Devnet-only guard for Kinvolt demo scripts.
// Refuses non-devnet endpoints, and (when an RPC client is supplied)
// verifies the cluster genesis hash before any transaction is sent.
// Devnet keys must never be reused on mainnet.
export const DEVNET_GENESIS_HASH = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
export const DEFAULT_DEVNET_RPC = 'https://api.devnet.solana.com'
export const DEFAULT_DEVNET_WS = 'wss://api.devnet.solana.com'

export function rpcEndpointFromEnv(env = process.env) {
  return env.SOLANA_RPC_URL || DEFAULT_DEVNET_RPC
}

/** Derive the WebSocket endpoint from the configured RPC endpoint. */
export function wsEndpointFromRpc(endpoint = rpcEndpointFromEnv()) {
  assertDevnetEndpoint(endpoint)
  const url = new URL(endpoint)
  url.protocol = url.protocol === 'http:' ? 'ws:' : 'wss:'
  return url.toString().replace(/\/$/, '')
}

export function assertDevnetEndpoint(endpoint) {
  let url
  try {
    url = new URL(endpoint)
  } catch {
    throw new Error(`Refusing to run: invalid RPC endpoint "${endpoint}". Kinvolt demo scripts are devnet-only.`)
  }
  const hostAndPath = `${url.hostname}${url.pathname}`.toLowerCase()
  if (!hostAndPath.includes('devnet')) {
    throw new Error(
      `Refusing to run: RPC endpoint "${endpoint}" does not identify as devnet. ` +
      'Kinvolt demo scripts are devnet-only and must never run against mainnet.',
    )
  }
  return endpoint
}

export async function assertDevnetRpc(rpc, endpoint) {
  if (endpoint) assertDevnetEndpoint(endpoint)
  if (rpc && typeof rpc.getGenesisHash === 'function') {
    const genesis = await rpc.getGenesisHash().send()
    if (genesis !== DEVNET_GENESIS_HASH) {
      throw new Error(
        `Refusing to run: RPC genesis hash ${genesis} is not Solana devnet ` +
        `(${DEVNET_GENESIS_HASH}). Kinvolt demo scripts are devnet-only.`,
      )
    }
  }
}
