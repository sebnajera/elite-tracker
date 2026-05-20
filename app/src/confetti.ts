import confetti from 'canvas-confetti'

const C = ['#ffffff', '#a78bfa', '#f5d76e', '#7c5cff', '#39d353', '#e1306c']
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

function burst() {
  confetti({
    particleCount: Math.round(rnd(50, 90)),
    spread: rnd(55, 80),
    origin: { y: 0.7 },
    colors: C,
  })
}
function fountain() {
  confetti({ particleCount: 60, angle: 90, spread: 45, startVelocity: 55, origin: { y: 0.75 }, colors: C })
}
function sideCannons() {
  const end = Date.now() + rnd(700, 1100)
  ;(function f() {
    confetti({ particleCount: 4, angle: 60, spread: 70, origin: { x: 0 }, colors: C })
    confetti({ particleCount: 4, angle: 120, spread: 70, origin: { x: 1 }, colors: C })
    if (Date.now() < end) requestAnimationFrame(f)
  })()
}
function stars() {
  confetti({
    particleCount: 40,
    spread: 360,
    startVelocity: 28,
    scalar: rnd(0.9, 1.4),
    shapes: ['star'],
    origin: { y: 0.6 },
    colors: ['#f5d76e', '#ffffff', '#a78bfa'],
  })
}
function fireworks() {
  const end = Date.now() + rnd(1800, 2600)
  ;(function f() {
    confetti({
      particleCount: 7,
      startVelocity: 45,
      spread: 360,
      ticks: 70,
      origin: { x: Math.random(), y: Math.random() * 0.5 },
      colors: C,
    })
    if (Date.now() < end) requestAnimationFrame(f)
  })()
}
function bigPop() {
  confetti({ particleCount: 170, spread: 110, origin: { y: 0.6 }, colors: C })
  setTimeout(stars, 250)
}

// Variantes por nivel. La elección es aleatoria → nunca se siente igual.
const POOLS: Record<number, (() => void)[]> = {
  1: [burst, fountain, stars, sideCannons],
  2: [sideCannons, fireworks, () => { burst(); setTimeout(stars, 200) }],
  3: [fireworks, bigPop, () => { sideCannons(); setTimeout(fireworks, 300) }],
}

// Variable-ratio: a veces sube de nivel sin avisar (sorpresa = dopamina).
export function celebrate(level: number): void {
  let lvl = Math.min(3, Math.max(1, level))
  if (lvl < 3 && Math.random() < 0.18) lvl += 1 // upgrade inesperado
  const pool = POOLS[lvl]
  pool[Math.floor(Math.random() * pool.length)]()
  if (Math.random() < 0.12) setTimeout(stars, rnd(400, 900)) // chispa extra random
}
