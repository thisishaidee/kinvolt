// Kinvolt household registry + power credits (demo module).
//
// ENFORCEMENT LEVEL (honest disclosure): this is an off-chain registry service
// module, NOT an on-chain program. Redemption requires an Ed25519 signature
// from the household wallet over a canonical message (verified here), the
// wallet must be on the verified-household list, nonces are single-use, and
// balances are tracked in this module's state. It does not rely on a DBC
// transfer hook (which is revoked at graduation). A production version would
// move this registry + balances into an on-chain program; for the Shipmas
// devnet demo the signature check + registry gate is the enforcement.
// Credit balances are SIMULATED kWh demo balances — no real electricity.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
export function base58Decode(str) {
  let n = 0n
  for (const c of str) {
    const i = B58.indexOf(c)
    if (i < 0) throw new Error(`invalid base58 char: ${c}`)
    n = n * 58n + BigInt(i)
  }
  let hex = n.toString(16)
  if (hex.length % 2) hex = '0' + hex
  const bytes = n === 0n ? [] : [...Buffer.from(hex, 'hex')]
  for (const c of str) { if (c === '1') bytes.unshift(0); else break }
  return Buffer.from(bytes)
}

export function verifyWalletSignature(walletAddress, message, signatureBytes) {
  const pub = base58Decode(walletAddress)
  if (pub.length !== 32) return false
  // Ed25519 SPKI DER prefix + raw 32-byte public key
  const der = Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), pub])
  const key = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' })
  return crypto.verify(null, Buffer.from(message, 'utf8'), key, Buffer.from(signatureBytes))
}

export const redeemMessage = (campaignId, wallet, kwh, nonce) =>
  `kinvolt-redeem:${campaignId}:${wallet}:${kwh}:${nonce}`

/** Sign a redemption with a @solana/kit keypair signer. Returns Uint8Array sig. */
export async function signRedeem(signer, campaignId, kwh, nonce) {
  const msg = redeemMessage(campaignId, signer.address, kwh, nonce)
  const [sigs] = await signer.signMessages([
    { content: new TextEncoder().encode(msg), signatures: {} },
  ])
  return sigs[signer.address]
}

export class HouseholdRegistry {
  /**
   * @param {string} campaignId
   * @param {{statePath?: string}|string} [options] Optional JSON file path.
   *   When given, households/balances/used nonces/log load on construct
   *   (if the file exists) and persist atomically (tmp + rename) on change,
   *   so a process restart preserves balances and replay protection.
   *   Without it the registry is in-memory only (demo/test default).
   */
  constructor(campaignId, options = {}) {
    this.campaignId = campaignId
    this.statePath = typeof options === 'string' ? options : options.statePath || null
    this.households = new Map() // wallet -> { label, creditKwh (simulated), redeemedKwh }
    this.usedNonces = new Set()
    this.log = []
    if (this.statePath && fs.existsSync(this.statePath)) this.#load()
  }

  #load() {
    const data = JSON.parse(fs.readFileSync(this.statePath, 'utf8'))
    if (data.campaignId !== this.campaignId) {
      throw new Error(`registry state campaign mismatch: ${data.campaignId} !== ${this.campaignId}`)
    }
    for (const h of data.households || []) {
      this.households.set(h.wallet, { label: h.label, creditKwh: h.creditKwh, redeemedKwh: h.redeemedKwh || 0 })
    }
    this.usedNonces = new Set(data.usedNonces || [])
    this.log = Array.isArray(data.log) ? data.log : []
  }

  #persist() {
    if (!this.statePath) return
    const data = {
      version: 1, campaignId: this.campaignId, simulated: true,
      households: [...this.households.entries()].map(([wallet, h]) => ({ wallet, ...h })),
      usedNonces: [...this.usedNonces], log: this.log,
    }
    fs.mkdirSync(path.dirname(path.resolve(this.statePath)), { recursive: true })
    const tmp = `${this.statePath}.tmp-${process.pid}`
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2))
    fs.renameSync(tmp, this.statePath) // atomic on same filesystem
  }

  addHousehold(wallet, label, creditKwh) {
    if (!wallet || typeof wallet !== 'string') throw new Error('wallet must be a non-empty string')
    if (!label || typeof label !== 'string') throw new Error('label must be a non-empty string')
    if (!Number.isFinite(creditKwh) || creditKwh < 0) throw new Error('creditKwh must be a finite number >= 0')
    if (this.households.has(wallet)) throw new Error(`household already registered: ${wallet}`)
    this.households.set(wallet, { label, creditKwh, redeemedKwh: 0 })
    this.#persist()
    return this
  }

  isVerified(wallet) { return this.households.has(wallet) }

  balanceKwh(wallet) {
    const h = this.households.get(wallet)
    return h ? h.creditKwh - h.redeemedKwh : null
  }

  /**
   * Redeem simulated kWh power credit. Succeeds only for a verified
   * household wallet presenting a valid signature over the canonical
   * message, with sufficient balance and a fresh nonce.
   */
  redeem({ wallet, kwh, nonce, signature }) {
    const reject = (reason) => {
      this.log.push({ wallet, kwh, nonce, result: 'REJECTED', reason })
      this.#persist()
      return { ok: false, reason }
    }
    if (!this.isVerified(wallet)) return reject('wallet is not a verified household')
    if (!Number.isFinite(kwh) || !(kwh > 0)) return reject('kwh must be a finite positive number')
    if (nonce === undefined || nonce === null || String(nonce).length === 0) return reject('nonce is required')
    const nonceKey = `${wallet}:${nonce}`
    if (this.usedNonces.has(nonceKey)) return reject('nonce already used (replay)')
    const msg = redeemMessage(this.campaignId, wallet, kwh, nonce)
    let valid = false
    try { valid = verifyWalletSignature(wallet, msg, signature) } catch { valid = false }
    if (!valid) return reject('invalid wallet signature')
    const h = this.households.get(wallet)
    if (kwh > h.creditKwh - h.redeemedKwh) return reject('insufficient power credit balance')
    this.usedNonces.add(nonceKey)
    h.redeemedKwh += kwh
    const entry = { wallet, label: h.label, kwh, nonce, result: 'REDEEMED', remainingKwh: h.creditKwh - h.redeemedKwh }
    this.log.push(entry)
    this.#persist()
    return { ok: true, ...entry }
  }

  snapshot() {
    return {
      campaignId: this.campaignId,
      simulated: true,
      households: [...this.households.entries()].map(([wallet, h]) => ({
        wallet, label: h.label, creditKwh: h.creditKwh,
        redeemedKwh: h.redeemedKwh, remainingKwh: h.creditKwh - h.redeemedKwh,
      })),
      log: this.log,
    }
  }
}
