# Kinvolt demonstration site

Canonical page: `index.html` (landing page plus three screens), no build
step. Individual screen mockups: `screen1-mockup.html` (collective
funding), `screen2-mockup.html` (installation verification),
`screen3-mockup.html` (household power allocation). Superseded
duplicates are in `../archive/`; screen mockups in this folder are current samples.

Open `index.html` directly, or serve the folder:
`python3 -m http.server 8734` then http://localhost:8734/

What is simulated or replayed: contribution replay, evidence checklist,
approval clicks, and power-credit balances. Website clicks do not submit
transactions.

What is recorded on devnet and linked: the 1.00544118 SOL funding
rehearsal (installer allocation paid through a single stand-in
fee-claimer wallet) and, separately, the 0.20108823 SOL multisig
campaign (0.180979407 SOL paid after two-of-three approval), plus the
registry snapshot anchor and redemption receipt. These were separate
tests, not one continuous campaign.

Photographs are real Pexels stock photographs used under the Pexels
licence (free to use; attribution not required). Source files are in
`assets/`; copies are embedded in the HTML for single-file preview.

Not deployed publicly. Devnet only; simulated credits; no real funds.
