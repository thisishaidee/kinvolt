import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { B, L } from '../data/proofLinks';
import type { ProofKey } from '../data/proofLinks';
import { useAppEffects } from '../hooks/useLandingEffects';
import logo from '../assets/logo.svg';

/**
 * the demo app from the original file (its script 5), converted to
 * react state. same routes (#app-fund, #app-verify, #app-spend,
 * #app-states, #app-proof), same markup, classes, copy and behaviour.
 * the original injected html strings into #app; here the same
 * structure is rendered as jsx.
 */

type ViewKey = 'fund' | 'verify' | 'spend' | 'states' | 'proof';
const VIEW_KEYS: ViewKey[] = ['fund', 'verify', 'spend', 'states', 'proof'];

const tx = (k: ProofKey, t = 'View'): ReactNode =>
  L[k] ? (
    <a className="tx" href={L[k]} target="_blank" rel="noopener">
      {t} ↗
    </a>
  ) : (
    ''
  );

const row = (a: ReactNode, v: ReactNode): ReactNode => (
  <div className="r">
    <span>{a}</span>
    <span>{v}</span>
  </div>
);

const H = (t: string, s: string): ReactNode => (
  <>
    <h1>{t}</h1>
    <p className="sub">{s}</p>
  </>
);

interface Msg {
  content: ReactNode;
  bad?: boolean;
}

export default function DemoApp() {
  const [route, setRoute] = useState<ViewKey | null>(() => {
    const k = location.hash.slice(5) as ViewKey;
    return location.hash.startsWith('#app-') && VIEW_KEYS.includes(k) ? k : null;
  });
  const [wallet, setWallet] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [bal, setBal] = useState(37.5);
  const [hist, setHist] = useState<number[]>([]);
  const [msg, setMsgState] = useState<Msg | null>(null);
  const [amount, setAmount] = useState('');
  const [evidence, setEvidence] = useState<number[]>([0, 0, 0, 0]);
  const [approvals, setApprovals] = useState<boolean[]>([false, false, false]);
  const [who, setWho] = useState<'household' | 'supporter'>('household');
  const [stage, setStage] = useState(0);
  const routeRef = useRef(route);
  routeRef.current = route;
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const onHash = (): void => {
      const k = location.hash.slice(5) as ViewKey;
      setRoute(location.hash.startsWith('#app-') && VIEW_KEYS.includes(k) ? k : null);
      scrollTo(0, 0);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('app', !!route);
    // a fresh view in the original starts with empty message/input state
    setMsgState(null);
    setAmount('');
    setEvidence([0, 0, 0, 0]);
    setApprovals([false, false, false]);
    setWho('household');
    setStage(0);
  }, [route]);

  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  useAppEffects([route, bal, hist, who]);

  const msgEl = (content: ReactNode, bad?: boolean): void => setMsgState({ content, bad });
  const wait = (t: string, fn: () => void): void => {
    msgEl(t);
    const atRoute = routeRef.current;
    timers.current.push(
      window.setTimeout(() => {
        if (routeRef.current === atRoute && atRoute) fn();
      }, 800),
    );
  };
  const connect = (): void => {
    if (wallet) return;
    setConnecting(true);
    timers.current.push(
      window.setTimeout(() => {
        setWallet(true);
        setConnecting(false);
      }, 800),
    );
  };

  const msgNode = (
    <div id="m" className={'msg' + (msg?.bad ? ' no' : '')} role="status">
      {msg?.content}
    </div>
  );

  if (!route) return <div id="app"></div>;

  let mainBefore: ReactNode = null;
  let mainAfter: ReactNode = null;
  let side: ReactNode = null;

  if (route === 'fund') {
    mainBefore = (
      <div>
        {H('Fund the roof', 'Compound 001. Target reached and graduated.')}
        <div className="big">
          1.005441180 <small>of 1.005441180 SOL</small>
        </div>
        <div className="track"></div>
      </div>
    );
    mainAfter = (
      <div>
        <h2>Where the money went</h2>
        <div className="quad">
          {(
            [
              ['navy', 'Paid in, gross', '1.053307844'],
              ['green', 'In reserve', '1.005441180'],
              ['orange', 'Trading fees, 0.25%', '0.002746354'],
              ['blue', 'Sold back out', '0.045120310'],
            ] as const
          ).map((x) => (
            <div className={`c ${x[0]}`} key={x[1]}>
              <p>{x[1]}</p>
              <b>{x[2]}</b>
              <p>SOL</p>
            </div>
          ))}
        </div>
        <p className="sub">
          Paid in differs from the reserve because of fees and one part sale. {tx('sell', 'Sale')}
        </p>
        <p className="sub">The price rises only 1 percent from start to finish.</p>
      
        <h2>Contributions</h2>
        <div className="homes2">
          {B.map((x) => (
            <a
              className={`c ${x[0][0] === 'H' ? 'cream' : 'sky'}`}
              href={x[2]}
              target="_blank"
              rel="noopener"
              key={x[0]}
            >
              <i className="roof"></i>
              <p>{x[0]}</p>
              <b>{(+x[1]).toFixed(3)}</b>
              <p>SOL ↗</p>
            </a>
          ))}
        </div>
      </div>
    );
    const review = (): void => {
      if (!wallet) return msgEl('Connect your wallet at the top first.', true);
      const v = +amount;
      if (!(v > 0)) return msgEl('Enter an amount above zero.', true);
      msgEl(
        <>
          {`You pay ${v} SOL for participation tokens. They give no ownership, profit or electricity. `}
          <button
            className="k wide"
            id="ok"
            onClick={() => wait('Sending…', () => msgEl('Preview complete. No transaction was sent.'))}
          >
            Confirm preview
          </button>
        </>,
      );
    };
    side = (
      <>
        <h2>Contribute</h2>
        <p className="sub">Preview only. This campaign is complete, so nothing is sent.</p>
        <input
          id="am"
          type="number"
          inputMode="decimal"
          placeholder="0.00 SOL"
          aria-label="Amount in SOL"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        {row('You receive', 'Participation tokens')}
        {row('You do not receive', 'Ownership, profit or power')}
        <button className="k wide" id="go" onClick={review}>
          Review
        </button>
        {msgNode}
      </>
    );
  }

  if (route === 'verify') {
    const S = ['Missing', 'Uploaded', 'Checked', 'Rejected'];
    mainBefore = (
      <div>
        {H('Verify installation', 'The installer is paid only after checks and two approvals.')}
        <h2>Evidence</h2>
        <div className="quad">
          {[
            'Panels mounted photos',
            'Inverter on with generation reading',
            'Household meters connected and tested',
            'Installer invoice matches agreed amount',
          ].map((e, i) => (
            <div className={`c l${i}`} key={e}>
              <h3>{e}</h3>
              <button
                className={'sx ev' + (evidence[i] ? ` s${evidence[i]}` : '')}
                data-s={evidence[i]}
                onClick={() =>
                  setEvidence((prev) => prev.map((v, k) => (k === i ? (v + 1) % 4 : v)))
                }
              >
                {S[evidence[i]]}
              </button>
            </div>
          ))}
        </div>
        <p className="sub">Upload is a placeholder. Tap a status to change it.</p>
        <h2>Approvals, 2 of 3 needed</h2>
        <div className="reps">
          {['A', 'B', 'C'].map((r, i) => (
            <div className="c navy" key={r}>
              <span className="av">{r}</span>
              <p>Representative {r}</p>
              <button
                className={'sx ap' + (approvals[i] ? ' s2' : '')}
                onClick={() =>
                  setApprovals((prev) => prev.map((v, k) => (k === i ? !v : v)))
                }
              >
                {approvals[i] ? 'Approved' : 'Waiting'}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
    mainAfter = (
      <div>
        <h2>Real transactions</h2>
        {row('Compound 001 payment, stand in wallet', tx('pay'))}
        {row('Smaller campaign, Squads 2 of 3', tx('multi'))}
        {row('Graduation', tx('grad'))}
      </div>
    );
    const pay = (): void => {
      if (evidence.some((e) => e !== 2))
        return msgEl('Blocked: every evidence item must be checked first.', true);
      if (approvals.filter(Boolean).length < 2)
        return msgEl('Blocked: two representatives must approve.', true);
      wait('Paying…', () => msgEl('Demo payment complete. Nothing was sent.'));
    };
    side = (
      <>
        <h2>Installer payment</h2>
        <div className="big" style={{ marginTop: 0, fontSize: 34 }}>
          0.904897062 <small>SOL</small>
        </div>
        <p className="sub">Exactly 90 percent of target.</p>
        <button className="k wide" id="pay" onClick={pay}>
          Pay installer
        </button>
        {msgNode}
      </>
    );
  }

  if (route === 'spend') {
    mainBefore = (
      <div>
        {H('Spend power', 'Only verified households can spend.')}
      </div>
    );
    mainAfter = (
      <div>
        <h2>History</h2>
        {hist.map((x, i) => (
          <div className="r" key={i}>
            <span>{`${x.toFixed(1)} kWh, simulated`}</span>
            <span>Not on chain</span>
          </div>
        ))}
        {row('12.5 kWh, simulated', tx('receipt', 'Receipt'))}
        <h2>Household registry</h2>
        <p className="sub">
          The verified list is anchored on chain, so it cannot be quietly changed.
        </p>
        {tx('anchor', 'Registry anchor')}
      </div>
    );
    const review = (): void => {
      const v = +amount;
      if (!(v > 0)) return msgEl('Enter an amount above zero.', true);
      if (v > bal) return msgEl('That is more than your simulated balance.', true);
      msgEl(
        <>
          {`Before: ${bal.toFixed(1)} kWh. After: ${(bal - v).toFixed(1)} kWh, simulated.`}
          <button
            className="k wide"
            id="ok"
            onClick={() =>
              wait('Recording…', () => {
                setBal((b) => b - v);
                setHist((h) => [v, ...h]);
                msgEl('Simulated redemption recorded.');
              })
            }
          >
            Confirm
          </button>
        </>,
      );
    };
    side = (
      <>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className={who === 'household' ? 'k' : ''} id="hh" onClick={() => setWho('household')}>
            Household 1
          </button>
          <button className={who === 'supporter' ? 'k' : ''} id="un" onClick={() => setWho('supporter')}>
            Supporter
          </button>
        </div>
        <div id="who">
          {who === 'household' ? (
            <>
              <div className="big">
                {bal.toFixed(1)} <small>kWh simulated</small>
              </div>
              <p className="sub dot s2">Verified household</p>
              <input
                id="am"
                type="number"
                inputMode="decimal"
                placeholder="Amount in kWh"
                aria-label="Amount in kWh"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <button className="k wide" id="go" onClick={review}>
                Review
              </button>
              {msgNode}
            </>
          ) : (
            <>
              <p className="sub dot s3" style={{ marginTop: 28 }}>
                Not verified
              </p>
              <p>Thank you for helping fund the roof. Funding does not buy someone else electricity.</p>
              <button
                className="wide"
                id="rq"
                onClick={() =>
                  msgEl('Demo only. No request is sent, and who confirms residency is still open.')
                }
              >
                Request verification
              </button>
              {msgNode}
            </>
          )}
        </div>
      </>
    );
  }

  if (route === 'states') {
    const S: Array<[string, string]> = [
      ['Funding', 'Neighbours and supporters pay toward the target.'],
      ['Target reached', 'The collection pot is full and the campaign graduates.'],
      ['Installation pending', 'The installer works and evidence is gathered.'],
      ['Installation verified', 'Evidence is checked and 2 of 3 have approved.'],
      ['Lights on', 'Verified households spend power credits.'],
      [
        'Funding expired',
        'Contributors can sell back while the campaign is open. Late sellers may receive less. Deadline and rules are published before anyone contributes.',
      ],
      [
        'Dispute',
        'What is disputed, who decides and what happens to the money while waiting are open questions for the team.',
      ],
    ];
    mainBefore = (
      <div>
        {H('Campaign path', 'Choose a stage to see what happens.')}
        <div className="path" style={{ marginTop: 28 }}>
          {S.map((x, i) => (
            <button
              data-i={i}
              className={stage === i ? 'on' : ''}
              onClick={() => setStage(i)}
              key={x[0]}
            >
              {x[0]}
            </button>
          ))}
        </div>
      </div>
    );
    side = (
      <>
        <h2 id="sn">{S[stage][0]}</h2>
        <p id="sd" className="sub">
          {S[stage][1]}
        </p>
      </>
    );
  }

  if (route === 'proof') {
    const card = (
      cls: string,
      t: string,
      d: string,
      art: ReactNode,
      k: ProofKey,
    ): ReactNode => (
      <a className={`c ${cls}`} href={L[k]} target="_blank" rel="noopener" key={t}>
        <div className="viz">{art}</div>
        <h3>{t}</h3>
        <p>{d}</p>
        <em>View transaction ↗</em>
      </a>
    );
    const lim: Array<[string, string]> = [
      ['Devnet only', 'No real money. Power credits are simulated.'],
      ['Placeholder upload', 'Evidence upload is not real yet.'],
      [
        'Credits off chain',
        'Balances run in a module anchored on chain, not enforced by an on chain program.',
      ],
      [
        'Thin pool',
        '90 percent funds the roof, 10 percent seeds trading. Selling a large amount later would lose a lot to price impact.',
      ],
      ['No refund promise', 'Selling back before completion is a market exit.'],
      [
        'Unchecked',
        'Roof permission, metering rules, maintenance, households moving out, trademark, legal review.',
      ],
      [
        'Not ownership',
        'The token records participation. No profit, repayment or right to electricity.',
      ],
    ];
    mainBefore = (
      <div>
        {H('Proof you can check', 'Open any card to check it on Solana devnet.')}
        <div className="bento">
          {card(
            'navy w4',
            'Target reached, then graduated',
            'The pool moved to DAMM v2.',
            <>
              <b>1.005441180 SOL</b>
              <i className="fill"></i>
            </>,
            'grad',
          )}
          {card('orange w2', 'Fair sell back', 'Household 1 sold half for about what it paid.', <b>+0.27%</b>, 'sell')}
          {card('green w2', 'Installer paid 90%', 'Compound 001, by a stand in wallet.', <span className="ring"></span>, 'pay')}
          {card(
            'blue w2',
            'Two keys, not one',
            'Smaller campaign, real Squads multisig.',
            <span className="keys">
              <i></i>
              <i></i>
              <i></i>
            </span>,
            'multi',
          )}
          {card(
            'cream w2',
            'List anchored',
            'A changed household list would not match.',
            <code>
              2zhVbb4S
              <br />
              EbnT2XG5
              <br />
              UKwrjopj
            </code>,
            'anchor',
          )}
        </div>
        <h2>Real and simulated</h2>
        <div className="bento">
          <div className="c navy w3">
            <h3>Real on devnet</h3>
            <p>Funding, sell back, graduation, installer payments, Squads multisig, registry anchor.</p>
          </div>
          <div className="c dash w3">
            <h3>Simulated</h3>
            <p>Power credits, evidence upload and the buttons in this demo.</p>
          </div>
        </div>
        <section className="questions questions-demo" aria-labelledby="demo-questions-title">
          <h2 id="demo-questions-title">Questions before you fund</h2>
          <p className="questions-sub">
            Tap a question. The answer is plain, including what we are still fixing step by step.
          </p>
          <div className="question-list">
            {lim.map((x, i) => (
              <details key={x[0]} open={i === 0}>
                <summary>{x[0]}</summary>
                <p>{x[1]}</p>
              </details>
            ))}
          </div>
        </section>
        <h2>Records</h2>
        <p>
          {['RESULTS', 'RESULTS2', 'RESULTS3'].map((n, i) => (
            <span key={n}>
              {i > 0 ? ' \u00a0 \u00a0 ' : ''}
              <a
                className="tx"
                href={`https://github.com/thisishaidee/kinvolt/blob/main/${n}.md`}
                target="_blank"
                rel="noopener"
              >
                {n} ↗
              </a>
            </span>
          ))}
        </p>
      </div>
    );
  }

  return (
    <div id="app" data-k={route}>
      <nav className="tb">
        <a className="logo brandmark" aria-label="Kinvolt" href="#top" style={{ textDecoration: 'none' }}>
          <img src={logo} alt="" aria-hidden="true" /><span className="wordmark-rest">involt</span>
        </a>
        <div className="tabs">
          {VIEW_KEYS.map((x) => (
            <a className={x === route ? 'on' : ''} href={`#app-${x}`} key={x}>
              {x[0].toUpperCase() + x.slice(1)}
            </a>
          ))}
        </div>
        <button id="wl" onClick={connect}>
          {wallet ? 'Demo wallet connected' : connecting ? 'Connecting…' : 'Connect wallet'}
        </button>
      </nav>
      <div className="wrap">
        {route === 'proof' ? (
          mainBefore
        ) : route === 'states' ? (
          <>
            {mainBefore}
            <section className="side">{side}</section>
          </>
        ) : (
          <>
            {mainBefore}
            <section className="side">{side}</section>
            {mainAfter}
          </>
        )}
      </div>
    </div>
  );
}
