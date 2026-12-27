# Kinvolt demo site

Single self-contained `index.html`, no build step, no dependencies.

Open: double-click `index.html`, or serve the folder:
`python3 -m http.server 8734` then http://localhost:8734/

Three screens: Fund (replays real devnet rehearsal contributions with tx links,
gross/reserve/fees/sell-back shown separately), Verify (evidence checklist +
2-of-3 multisig simulation, one approval blocked), Spend (simulated kWh,
verified redeem, unverified rejected). Honest limits + campaign states included.

Simulated: evidence upload, credit balances, approval clicks.
Real: all devnet transaction links (rehearsal buys/sell-back, multisig
installer payment, registry anchor, redemption receipt).
Not deployed publicly.
