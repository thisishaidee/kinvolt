import { useEffect } from 'react';

/**
 * the original file's landing-page scripts, converted to typescript
 * and run once on mount with cleanup. behaviour is unchanged:
 *
 * script 0: hero windows light up one by one.
 * script 1: sticky top bar + scroll progress, entrance animations.
 * script 2: how-it-works day scene (tabs, tint, stars, fireflies).
 * script 3: wire progress line and lit nodes.
 * script 4: webgl breeze over the house photo + drifting leaves,
 *           with the pause/start button and reduced-motion handling.
 */
export function useLandingEffects(): void {
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    const $ = (id: string): HTMLElement | null => document.getElementById(id);
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

    // ---- script 0: window lighting sequence ----
    const windowTimers: number[] = [];
    document.querySelectorAll('.frame .w').forEach((e, i) => {
      windowTimers.push(window.setTimeout(() => e.classList.add('on'), 900 + i * 350));
    });
    cleanups.push(() => windowTimers.forEach((t) => clearTimeout(t)));

    // ---- script 1: top bar, progress, entrance animations ----
    const topBar = $('top');
    const prog = $('prog');
    const onScrollChrome = (): void => {
      if (topBar) topBar.classList.toggle('show', scrollY > 520);
      if (prog) {
        prog.style.scale =
          scrollY / (document.documentElement.scrollHeight - innerHeight) + ' 1';
      }
    };
    addEventListener('scroll', onScrollChrome, { passive: true });
    cleanups.push(() => removeEventListener('scroll', onScrollChrome));

    if (!calm) {
      const q = (s: string): Element[] => [...document.querySelectorAll(s)];
      const up = (e: Element, d = 0): Animation =>
        e.animate(
          [
            { opacity: 0, translate: '0 28px' },
            { opacity: 1, translate: '0 0' },
          ],
          { duration: 800, delay: d, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' },
        );
      q('.frame .hero>*').forEach((e, i) => up(e, i * 130));
      const observers: IntersectionObserver[] = [];
      const on = (sel: string, fn: (e: Element, i: number) => void): void => {
        q(sel).forEach((e, i) => {
          const o = new IntersectionObserver(
            ([x]) => {
              if (x.isIntersecting) {
                o.disconnect();
                fn(e, i);
              }
            },
            { threshold: 0.2 },
          );
          o.observe(e);
          observers.push(o);
        });
      };
      on('.band h2,.chart,.two>div>div,#limits li,.dusk h2', (e) => up(e));
      on('.st,.tile', (e, i) => up(e, (i % 3) * 140));
      on('.gr .ln', (e, i) => up(e, 500 + (i % 3) * 450));
      on('.chart svg', (e) =>
        e.animate(
          [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
          { duration: 1600, easing: 'ease-in-out', fill: 'backwards' },
        ),
      );
      const countRafs: number[] = [];
      on('.bl .big', (e) => {
        const n = e.firstChild;
        if (!n) return;
        const t0 = performance.now();
        const f = (t: number): void => {
          const k = Math.max(0, Math.min(1, (t - t0 - 300) / 1400));
          n.textContent = (50 - 12.5 * k).toFixed(1) + ' ';
          if (k < 1) countRafs.push(requestAnimationFrame(f));
        };
        f(t0);
      });
      on('.meter', (e) =>
        e.animate([{ backgroundSize: '133% 100%' }, { backgroundSize: '100% 100%' }], {
          duration: 1600,
        }),
      );
      cleanups.push(() => {
        observers.forEach((o) => o.disconnect());
        countRafs.forEach((r) => cancelAnimationFrame(r));
      });
    }

    // ---- script 2: how-it-works day scene ----
    const sec = $('how');
    if (sec) {
      const tabs = [...sec.querySelectorAll<HTMLButtonElement>('.tabs3 button')];
      const sw = [...sec.querySelectorAll<HTMLElement>('.sw')];
      const clamp = (v: number): number => Math.max(0, Math.min(1, v));
      const mix = (a: number[], b: number[], k: number): string =>
        'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)) + ')';
      let cur = 0;
      let to = 0;
      let timer: number | undefined;
      let last = 0;
      let raf = 0;
      let stopped = false;
      const paint = (): void => {
        const g = clamp(cur);
        const n = clamp(cur - 1);
        $('tint')?.setAttribute(
          'fill',
          n > 0 ? mix([255, 190, 135], [58, 72, 138], n) : mix([255, 255, 255], [255, 190, 135], g),
        );
        $('stars')?.setAttribute('opacity', String(clamp(n * 1.6 - 0.6)));
        $('flies')?.setAttribute('opacity', String(clamp(n * 1.6 - 0.5)));
        sw.forEach((e, i) => {
          e.style.opacity = String(clamp((cur + 0.35) * 6 - i * 0.7) * (0.55 + 0.45 * g));
        });
      };
      const step = (t: number): void => {
        if (stopped) return;
        const dt = Math.min((t - last) / 1000, 0.05) || 0;
        last = t;
        cur += Math.sign(to - cur) * Math.min(Math.abs(to - cur), dt * 0.8);
        paint();
        raf = requestAnimationFrame(step);
      };
      const go = (i: number): void => {
        to = i;
        tabs.forEach((b, k) => b.classList.toggle('on', k === i));
      };
      const auto = (): void => {
        clearInterval(timer);
        timer = window.setInterval(() => go((to + 1) % 3), 4200);
      };
      const tabHandlers = tabs.map((b) => {
        const handler = (): void => {
          clearInterval(timer);
          go(+(b.dataset.i ?? 0));
        };
        b.addEventListener('click', handler);
        return { b, handler };
      });
      go(0);
      raf = requestAnimationFrame(step);
      const shot = sec.querySelector('.shot');
      let observer: IntersectionObserver | undefined;
      if (shot) {
        observer = new IntersectionObserver(
          ([x]) => {
            clearInterval(timer);
            if (x.isIntersecting && !matchMedia('(prefers-reduced-motion:reduce)').matches) auto();
          },
          { threshold: 0.4 },
        );
        observer.observe(shot);
      }
      cleanups.push(() => {
        stopped = true;
        cancelAnimationFrame(raf);
        clearInterval(timer);
        observer?.disconnect();
        tabHandlers.forEach(({ b, handler }) => b.removeEventListener('click', handler));
      });
    }

    // ---- script 3: wire progress line ----
    const ln = $('line');
    const curEl = $('cur');
    if (ln && curEl) {
      const nodes = [...ln.querySelectorAll<HTMLElement>('.node')];
      const lm = [...document.querySelectorAll('.lm')];
      const run = (): void => {
        const h = Math.max(
          0,
          Math.min(ln.offsetHeight, innerHeight * 0.7 - ln.getBoundingClientRect().top),
        );
        curEl.style.height = h + 'px';
        nodes.forEach((n) => n.classList.toggle('lit', n.offsetTop + 56 < h));
        lm.forEach((e) =>
          e.classList.toggle('lit', e.getBoundingClientRect().top < innerHeight * 0.75),
        );
      };
      addEventListener('scroll', run, { passive: true });
      run();
      cleanups.push(() => removeEventListener('scroll', run));
    }

    // ---- script 4: webgl breeze + leaves ----
    const c = $('gl') as HTMLCanvasElement | null;
    const l = $('lv') as HTMLCanvasElement | null;
    const img = $('pic') as HTMLImageElement | null;
    const btn = $('br') as HTMLButtonElement | null;
    if (c && l && img && btn) {
      let on = !matchMedia('(prefers-reduced-motion:reduce)').matches;
      let time = 0;
      let last = 0;
      let raf = 0;
      let stopped = false;
      const label = (): void => {
        btn.textContent = on ? 'Pause breeze' : 'Start breeze';
      };
      label();
      const onBtn = (): void => {
        on = !on;
        label();
      };
      btn.addEventListener('click', onBtn);
      c.width = 1280;
      c.height = 720;
      const g = c.getContext('webgl');
      l.width = 1280;
      l.height = 720;
      const x = l.getContext('2d');
      interface Leaf {
        x: number;
        y: number;
        s: number;
        v: number;
        p: number;
        c: string;
      }
      const leaves: Leaf[] = Array.from({ length: 16 }, (_, i) => ({
        x: Math.random() * 1280,
        y: 200 + Math.random() * 500,
        s: 3 + Math.random() * 4,
        v: 30 + Math.random() * 40,
        p: i * 1.7,
        c: ['#f0862a', '#e9642a', '#f6b93b', '#f4a6b8'][i % 4],
      }));
      const start = (): void => {
        let U: WebGLUniformLocation | null = null;
        if (g) {
          const sh = (t: number, src: string): WebGLShader => {
            const o = g.createShader(t) as WebGLShader;
            g.shaderSource(o, src);
            g.compileShader(o);
            return o;
          };
          const p = g.createProgram() as WebGLProgram;
          g.attachShader(
            p,
            sh(
              g.VERTEX_SHADER,
              'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x+1.,1.-a.y)/2.;gl_Position=vec4(a,0,1);}',
            ),
          );
          g.attachShader(
            p,
            sh(
              g.FRAGMENT_SHADER,
              `precision mediump float;varying vec2 v;uniform sampler2D s;uniform float t;
void main(){vec3 k=texture2D(s,v).rgb;float leafy=smoothstep(0.,.14,max(k.r,k.g)-k.b);
float line=v.x<.5?mix(.82,.71,v.x*2.):mix(.71,.61,v.x*2.-1.);float grass=smoothstep(line,line+.12,v.y);
float tree=max(smoothstep(1.,.6,length((v-vec2(.07,.42))/vec2(.14,.24))),smoothstep(1.,.6,length((v-vec2(.04,.72))/vec2(.14,.13))))*leafy;
float bush=smoothstep(1.,.5,length((v-vec2(.92,.555))/vec2(.085,.1)))*leafy;
float gust=.7+.3*sin(t*.5-v.x*3.);
vec2 d=vec2(0.);d.x=grass*sin(t*1.3-v.x*18.+v.y*7.)*.0016*v.y+(tree+bush)*sin(t*1.1-v.x*14.+v.y*17.)*.0013;
d.y=(tree+bush)*sin(t*1.5+v.x*23.+v.y*13.)*.0007;
gl_FragColor=texture2D(s,v+d*gust);}`,
            ),
          );
          g.linkProgram(p);
          g.useProgram(p);
          g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
          g.bufferData(
            g.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
            g.STATIC_DRAW,
          );
          const a = g.getAttribLocation(p, 'a');
          g.enableVertexAttribArray(a);
          g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
          g.bindTexture(g.TEXTURE_2D, g.createTexture());
          [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T].forEach((q) =>
            g.texParameteri(g.TEXTURE_2D, q, g.CLAMP_TO_EDGE),
          );
          g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
          g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, img);
          U = g.getUniformLocation(p, 't');
        }
        const f = (now: number): void => {
          if (stopped) return;
          const dt = Math.min((now - last) / 1000, 0.05);
          last = now;
          if (on) time += dt;
          if (g) {
            g.uniform1f(U, time);
            g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
          }
          if (x) {
            x.clearRect(0, 0, 1280, 720);
            if (on)
              for (const q of leaves) {
                q.x += q.v * dt;
                q.y += (12 + Math.sin(time * 2 + q.p) * 22) * dt;
                if (q.x > 1300 || q.y > 730) {
                  q.x = -20;
                  q.y = 180 + Math.random() * 420;
                }
                x.fillStyle = q.c;
                x.beginPath();
                x.ellipse(q.x, q.y, q.s, q.s * 0.5, Math.sin(time * 1.6 + q.p) * 1.4, 0, 7);
                x.fill();
              }
          }
          raf = requestAnimationFrame(f);
        };
        raf = requestAnimationFrame(f);
      };
      if (img.complete) start();
      else img.addEventListener('load', start, { once: true });
      cleanups.push(() => {
        stopped = true;
        cancelAnimationFrame(raf);
        btn.removeEventListener('click', onBtn);
        img.removeEventListener('load', start);
      });
    }

    return () => cleanups.forEach((fn) => fn());
  }, []);
}

/**
 * script 6 from the original file: entrance animation, card tilt and
 * count-up numbers inside the demo app (#app). the original watched
 * #app with a mutation observer because views were injected as html;
 * in react the same pass runs after each render of the demo app.
 */
export function useAppEffects(deps: unknown[]): void {
  useEffect(() => {
    const A = document.getElementById('app');
    if (!A || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const rafs: number[] = [];
    const count = (e: Element): void => {
      const n = e.firstChild;
      if (!n || n.nodeType !== 3) return;
      const full = n.textContent ?? '';
      const m = full.match(/^([+]?)([\d.]+)(.*)$/);
      if (!m) return;
      const v = +m[2];
      const d = (m[2].split('.')[1] || '').length;
      const t0 = performance.now();
      const f = (t: number): void => {
        const k = Math.min(1, Math.max(0, (t - t0) / 1100));
        if (!n.isConnected) return;
        n.textContent =
          k < 1 ? m[1] + (v * (1 - Math.pow(1 - k, 3))).toFixed(d) + m[3] : full;
        if (k < 1) rafs.push(requestAnimationFrame(f));
      };
      f(t0);
    };
    A.querySelectorAll<HTMLElement>('.c:not([data-l]),.side:not([data-l])').forEach((c, i) => {
      c.dataset.l = '1';
      c.style.setProperty('--d', (i % 6) * 0.35 + 's');
      c.animate(
        [
          { opacity: 0, translate: '0 34px', scale: 0.94 },
          { opacity: 1, translate: '0 0', scale: 1 },
        ],
        {
          duration: 650,
          delay: Math.min(i, 10) * 70,
          easing: 'cubic-bezier(.2,.9,.3,1.2)',
          fill: 'backwards',
        },
      );
      if (!c.classList.contains('c')) return;
      c.onpointermove = (e: PointerEvent) => {
        const r = c.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        c.style.setProperty('--x', px * 100 + '%');
        c.style.setProperty('--y', py * 100 + '%');
        c.style.transform =
          'perspective(700px) rotateX(' +
          (0.5 - py) * 7 +
          'deg) rotateY(' +
          (px - 0.5) * 7 +
          'deg)';
      };
      c.onpointerleave = () => {
        c.style.transform = '';
      };
    });
    A.querySelectorAll('.c b:not([data-l]),.big:not([data-l])').forEach((e) => {
      (e as HTMLElement).dataset.l = '1';
      count(e);
    });
    return () => rafs.forEach((r) => cancelAnimationFrame(r));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
