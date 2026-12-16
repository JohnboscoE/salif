// The landing page's short film: five scenes, each in a few steps. CSS draws every step from the
// film's data-scene and data-step; this file only moves them along, and lets people pause or jump.
import './landing.css'

export const SCENE_COUNT = 5

/** [scene, step, how long the step stays on screen in ms]. */
export const TIMELINE: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 700], [1, 1, 2600], [1, 2, 2600],            // the walk, then "Out"
  [2, 0, 900], [2, 1, 1100], [2, 2, 3400],            // pick oxytocin, clinics appear
  [3, 0, 2600], [3, 1, 2800], [3, 2, 3600],           // today, 3 days later, 8 days later
  [4, 0, 1300], [4, 1, 1000], [4, 2, 700], [4, 3, 3000], // code, choice, send, new stamp lands
  [5, 0, 1800], [5, 1, 900], [5, 2, 3200],            // menu, reply "1", next menu
]

function startFilm(film: HTMLElement) {
  const playBtn = film.querySelector<HTMLButtonElement>('.play')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let at = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let playing = !reduced
  let visible = true

  const show = (i: number) => {
    at = (i + TIMELINE.length) % TIMELINE.length
    const [scene, step] = TIMELINE[at]!
    film.dataset.scene = String(scene)
    film.dataset.step = String(step)
  }
  // With reduced motion, a scene is shown at its last step: what it ends on, without the movement.
  const lastStepOf = (scene: number) => { let i = TIMELINE.length - 1; while (i > 0 && TIMELINE[i]![0] !== scene) i--; return i }
  const firstStepOf = (scene: number) => TIMELINE.findIndex(([s]) => s === scene)

  const tick = () => {
    clearTimeout(timer)
    if (!playing || !visible) return
    timer = setTimeout(() => { show(at + 1); tick() }, TIMELINE[at]![2])
  }
  const setPlaying = (on: boolean) => {
    playing = on
    playBtn.textContent = on ? 'Pause' : 'Play'
    playBtn.setAttribute('aria-pressed', String(!on))
    tick()
  }

  playBtn.addEventListener('click', () => setPlaying(!playing))
  film.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => b.addEventListener('click', () => {
    const scene = Number(b.dataset.go)
    show(reduced || !playing ? lastStepOf(scene) : firstStepOf(scene))
    tick()
  }))
  // Only runs while it can be seen, to spare cheap phones.
  new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; tick() }).observe(film)
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; tick() })

  if (reduced) { film.dataset.reduced = ''; show(lastStepOf(3)); setPlaying(false) }
  else { show(0); setPlaying(true) }
}

if (typeof document !== 'undefined') {
  const film = document.getElementById('film')
  if (film) startFilm(film)
}
