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

// A signed redemption is only valid inside a short window: expiresAt is
// a unix timestamp in seconds, part of the signed message, at most
// REDEEM_MAX_WINDOW_SECONDS ahead. An old captured signature cannot be
// presented later.
export const REDEEM_MAX_WINDOW_SECONDS = 300
export const redeemExpiry = (nowSeconds = Math.floor(Date.now() / 1000)) =>
  nowSeconds + REDEEM_MAX_WINDOW_SECONDS
export const redeemMessage = (campaignId, wallet, kwh, nonce, expiresAt) =>
  `kinvolt-redeem:${campaignId}:${wallet}:${kwh}:${nonce}:${expiresAt}`

/** Sign a redemption with a @solana/kit keypair signer. Returns Uint8Array sig. */
export async function signRedeem(signer, campaignId, kwh, nonce, expiresAt) {
  const msg = redeemMessage(campaignId, signer.address, kwh, nonce, expiresAt)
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
    this.maxLogEntries = (typeof options === 'object' && options.maxLogEntries) || 1000
    this.now = (typeof options === 'object' && options.now) ||
      (() => Math.floor(Date.now() / 1000))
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
    this.log = Array.isArray(data.log) ? data.log.slice(-this.maxLogEntries) : []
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
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 })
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
  #pushLog(entry) {
    this.log.push(entry)
    // Cap the log so rejected requests cannot grow it without limit.
    // Replay protection lives in usedNonces, not the log, so trimming
    // old entries never reopens a used nonce.
    if (this.log.length > this.maxLogEntries) {
      this.log.splice(0, this.log.length - this.maxLogEntries)
    }
  }

  redeem({ wallet, kwh, nonce, signature, expiresAt }) {
    const nowSeconds = this.now()
    const reject = (reason) => {
      this.#pushLog({ wallet, kwh, nonce, result: 'REJECTED', reason })
      this.#persist()
      return { ok: false, reason }
    }
    if (!Number.isFinite(expiresAt)) return reject('redemption expiry is required')
    if (expiresAt < nowSeconds) return reject('redemption signature expired')
    if (expiresAt > nowSeconds + REDEEM_MAX_WINDOW_SECONDS) {
      return reject('redemption expiry is too far in the future')
    }
    if (!this.isVerified(wallet)) return reject('wallet is not a verified household')
    if (!Number.isFinite(kwh) || !(kwh > 0)) return reject('kwh must be a finite positive number')
    if (nonce === undefined || nonce === null || String(nonce).length === 0) return reject('nonce is required')
    const nonceKey = `${wallet}:${nonce}`
    if (this.usedNonces.has(nonceKey)) return reject('nonce already used (replay)')
    const msg = redeemMessage(this.campaignId, wallet, kwh, nonce, expiresAt)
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
