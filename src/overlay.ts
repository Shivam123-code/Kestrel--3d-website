import { CHAPTERS, N } from './chapters'
import { COLORWAYS } from './keyboard'

const WORDS = [
  'KESTREL', 'ALUMINIUM', 'ASSEMBLY', 'SWITCH', 'LAYOUT',
  'TOPOLOGY', 'SECTION', 'FINISH', 'ACOUSTICS', 'RESERVE',
]

const TICKER = [
  'CNC 6063 T6', 'WEIGHT 1.42 KG', 'PLATE FR4 1.5 MM', 'SWITCH 53.5 G LINEAR',
  'CASE PVD ANODISED', '75 000 000 KEY PRESSES', 'TYPING ANGLE 8 DEG',
  'GASKET PORON 2.5 MM', 'POLL RATE 1000 HZ', 'USB-C DETACHABLE',
]

export interface Callout {
  el: HTMLElement
  anchor: [number, number, number]
  chapters: number[]
}

export class Overlay {
  root = document.createElement('div')
  private wordmark!: HTMLElement
  private railItems: HTMLElement[] = []
  private panels: HTMLElement[] = []
  private railFill!: HTMLElement
  private progressLabel!: HTMLElement
  callouts: Callout[] = []
  onColorway: (i: number) => void = () => {}
  private activeIndex = -1

  constructor() {
    this.root.className = 'ui'
    document.body.appendChild(this.buildBackdrop())
    document.body.appendChild(this.root)
    this.buildChrome()
    this.buildPanels()
    this.buildCallouts()
    this.buildScrollSpacers()
  }

  private buildBackdrop() {
    const bg = document.createElement('div')
    bg.className = 'backdrop'
    this.wordmark = document.createElement('div')
    this.wordmark.className = 'wordmark'
    this.wordmark.textContent = WORDS[0]
    bg.appendChild(this.wordmark)
    return bg
  }

  private buildChrome() {
    this.root.insertAdjacentHTML(
      'beforeend',
      `
      <header class="topbar">
        <div class="brand">Kestrel<sup>v1</sup></div>
        <nav class="topnav">
          <button class="ghost" type="button">MENU</button>
          <button class="pill" type="button">Reserve <span>$249</span></button>
        </nav>
      </header>

      <aside class="rail">
        <div class="rail-track"><i></i></div>
        <ol class="rail-list">
          ${CHAPTERS.map((c) => `<li><span class="tick"></span>${c.num}</li>`).join('')}
        </ol>
        <div class="rail-foot"><span class="pct">00</span><span class="pct-label">%</span></div>
      </aside>

      <footer class="ticker">
        <div class="ticker-track">
          ${[0, 1]
            .map(
              () =>
                `<span class="ticker-set">${TICKER.map((t) => `<em>${t}</em>`).join('')}</span>`
            )
            .join('')}
        </div>
      </footer>

      <div class="scrollhint"><span></span>SCROLL</div>
    `
    )
    this.railItems = Array.from(this.root.querySelectorAll('.rail-list li'))
    this.railFill = this.root.querySelector('.rail-track i')!
    this.progressLabel = this.root.querySelector('.pct')!
  }

  private buildPanels() {
    const wrap = document.createElement('div')
    wrap.className = 'panels'
    CHAPTERS.forEach((c, i) => {
      const p = document.createElement('section')
      p.className = `panel panel-${c.id}`
      p.innerHTML = `
        <p class="kicker"><i>${c.num}</i>${c.kicker}</p>
        <h2 class="title">${c.title.map((l) => `<span>${l}</span>`).join('')}</h2>
        <p class="body">${c.body}</p>
        <dl class="meta">
          ${c.meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}
        </dl>
        ${i === 7 ? this.swatchMarkup() : ''}
        ${
          i === N - 1
            ? `<div class="cta"><button class="pill big" type="button">RESERVE $249</button><span class="cta-note">Refundable · ships Q4</span></div>`
            : ''
        }
      `
      wrap.appendChild(p)
      this.panels.push(p)
    })
    this.root.appendChild(wrap)

    wrap.querySelectorAll<HTMLButtonElement>('.swatch').forEach((b, i) => {
      b.addEventListener('click', () => {
        wrap.querySelectorAll('.swatch').forEach((s) => s.classList.remove('on'))
        b.classList.add('on')
        this.onColorway(i)
      })
    })
  }

  private swatchMarkup() {
    return `<div class="swatches">${COLORWAYS.map(
      (c, i) =>
        `<button class="swatch${i === 0 ? ' on' : ''}" type="button" style="--sw:#${c.case
          .toString(16)
          .padStart(6, '0')}"><i></i><span>${c.name}</span></button>`
    ).join('')}</div>`
  }

  private buildCallouts() {
    const defs: { label: string; value: string; anchor: [number, number, number]; chapters: number[] }[] = [
      { label: 'PLATE', value: 'FR4 1.5 MM', anchor: [1.35, 0.17, -0.42], chapters: [1] },
      { label: 'SWITCH', value: '53.5 G LINEAR', anchor: [-0.45, 0.2, 0.42], chapters: [1] },
      { label: 'CHAMFER', value: '45 DEG POLISHED', anchor: [1.05, 0.2, 0.62], chapters: [1] },
      { label: 'WALL', value: '3.0 MM', anchor: [1.25, 0.1, -0.35], chapters: [6] },
      { label: 'CAVITY', value: '11.4 MM', anchor: [0.55, 0.06, 0.28], chapters: [6] },
    ]
    const layer = document.createElement('div')
    layer.className = 'callouts'
    defs.forEach((d) => {
      const el = document.createElement('div')
      el.className = 'callout'
      el.innerHTML = `<i class="dot"></i><i class="line"></i><span class="txt"><b>${d.label}</b>${d.value}</span>`
      layer.appendChild(el)
      this.callouts.push({ el, anchor: d.anchor, chapters: d.chapters })
    })
    this.root.appendChild(layer)
  }

  private buildScrollSpacers() {
    const scroller = document.createElement('div')
    scroller.className = 'scroller'
    scroller.innerHTML = CHAPTERS.map(() => '<div class="spacer"></div>').join('')
    document.body.appendChild(scroller)

    const footer = document.createElement('footer')
    footer.className = 'pagefoot'
    footer.innerHTML = `
      <div class="pagefoot-inner">
        <div><b>Kestrel 65</b><span>Anodised aluminium · 65 percent · gasket mount</span></div>
        <div class="cols">
          <ul><li>Specification</li><li>Switch options</li><li>Keycap profile</li></ul>
          <ul><li>Shipping</li><li>Warranty</li><li>Returns</li></ul>
        </div>
        <small>Demo build · fictional product · no affiliation with any keyboard brand.</small>
      </div>`
    document.body.appendChild(footer)
  }

  update(g: number, active: number, local: number) {
    if (active !== this.activeIndex) {
      this.activeIndex = active
      this.railItems.forEach((li, i) => li.classList.toggle('on', i === active))
      this.wordmark.textContent = WORDS[active]
    }
    this.railFill.style.transform = `scaleY(${g})`
    this.progressLabel.textContent = String(Math.round(g * 100)).padStart(2, '0')

    // panel fade: in over 0.10-0.28, out over 0.72-0.92
    this.panels.forEach((p, i) => {
      const lp = i === active ? local : -1
      let o = 0
      if (lp >= 0) {
        o = Math.min(smoothstep(0.08, 0.3, lp), 1 - smoothstep(0.7, 0.94, lp))
      }
      p.style.opacity = String(o)
      p.style.transform = `translate3d(0, ${(1 - o) * 16}px, 0)`
      p.style.pointerEvents = o > 0.6 ? 'auto' : 'none'
    })

    // wordmark drift
    const drift = (local - 0.5) * 14
    this.wordmark.style.transform = `translate3d(calc(-50% + ${-drift}vw), 0, 0)`

    const hint = this.root.querySelector<HTMLElement>('.scrollhint')!
    hint.style.opacity = String(Math.max(0, 1 - g * 14))
  }

  setCalloutScreen(i: number, x: number, y: number, visible: boolean) {
    const c = this.callouts[i]
    c.el.style.opacity = visible ? '1' : '0'
    c.el.style.transform = `translate3d(${x}px, ${y}px, 0)`
  }
}

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
