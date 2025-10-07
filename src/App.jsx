import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const EMOJIS = [
  '🍎','🍌','🍒','🍇','🍉','🍋','🍓','🥝',
  '🍑','🥥','🥕','🌽','🍔','🍕','🍟','🌮',
  '🍪','🧁','🍰','🍩','🍫','🍿','🥨','🧀',
  '⚽','🏀','🏈','🎾','🎲','🧩','🎯','🎮',
  '🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼',
]

const SIZES = [
  { id: 'easy', label: 'Easy (4×4)', rows: 4, cols: 4 },
  { id: 'medium', label: 'Medium (6×4)', rows: 6, cols: 4 },
  { id: 'hard', label: 'Hard (6×6)', rows: 6, cols: 6 },
]

function shuffle(array) {
  const a = array.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function useTimer(isRunning) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!isRunning) return
    const id = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [isRunning])
  const reset = () => setSeconds(0)
  return { seconds, reset }
}

function formatTime(t) {
  const m = Math.floor(t / 60).toString().padStart(2, '0')
  const s = (t % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

const Card = ({ card, onFlip, disabled }) => {
  return (
    <button
      onClick={() => !disabled && !card.flipped && !card.matched && onFlip(card.id)}
      className={`relative aspect-square w-full select-none rounded-2xl shadow-sm transition-transform duration-100 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 ${card.flipped || card.matched ? '' : 'active:scale-95'}`}
      aria-label={card.flipped || card.matched ? `Card ${card.emoji}` : 'Hidden card'}
    >
      <motion.div
        className="relative h-full w-full"
        initial={false}
        animate={{ rotateY: card.flipped || card.matched ? 180 : 0 }}
        transition={{ duration: 0.35 }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        <div
          className="absolute inset-0 grid place-items-center rounded-2xl bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-700 dark:to-slate-800"
          style={{ backfaceVisibility: 'hidden' }}
        >
          <span className="text-xl font-semibold text-slate-700 dark:text-slate-200">?</span>
        </div>
        <div
          className="absolute inset-0 grid place-items-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
        >
          <span className="text-3xl md:text-4xl" role="img" aria-hidden>
            {card.emoji}
          </span>
        </div>
      </motion.div>
      {card.matched && (
        <motion.div
          className="pointer-events-none absolute -inset-1 rounded-2xl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="h-full w-full rounded-2xl bg-gradient-to-br from-emerald-200/40 to-emerald-300/40 dark:from-emerald-500/10 dark:to-emerald-600/10" />
        </motion.div>
      )}
    </button>
  )
}

function makeDeck(rows, cols) {
  const need = (rows * cols) / 2
  const choices = shuffle(EMOJIS).slice(0, need)
  const deck = shuffle(
    choices
      .concat(choices)
      .map((emoji, i) => ({ id: i + 1, emoji, flipped: false, matched: false }))
  )
  return deck
}

export default function MemoryMatchGame() {
  const [size, setSize] = useState(SIZES[0])
  const [deck, setDeck] = useState(() => makeDeck(SIZES[0].rows, SIZES[0].cols))
  const [selection, setSelection] = useState([])
  const [moves, setMoves] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [finished, setFinished] = useState(false)
  const { seconds, reset: resetTimer } = useTimer(isRunning)
  const lockRef = useRef(false)

  const matchedPairs = useMemo(() => deck.filter((c) => c.matched).length / 2, [deck])
  const totalPairs = (size.rows * size.cols) / 2

  useEffect(() => {
    if (deck.length && deck.every((c) => c.matched)) {
      setIsRunning(false)
      setFinished(true)
      const key = `mm-best-${size.id}`
      const current = { seconds, moves }
      const bestRaw = localStorage.getItem(key)
      if (!bestRaw) {
        localStorage.setItem(key, JSON.stringify(current))
      } else {
        try {
          const best = JSON.parse(bestRaw)
          const better = current.seconds < best.seconds || (current.seconds === best.seconds && current.moves < best.moves)
          if (better) localStorage.setItem(key, JSON.stringify(current))
        } catch {}
      }
    }
  }, [deck, seconds, moves, size])

  const best = (() => {
    try {
      const raw = localStorage.getItem(`mm-best-${size.id}`)
      if (!raw) return null
      return JSON.parse(raw)
    } catch { return null }
  })()

  const flip = (id) => {
    if (lockRef.current) return
    if (!isRunning) setIsRunning(true)

    setDeck((d) => d.map((c) => (c.id === id ? { ...c, flipped: true } : c)))
    setSelection((sel) => {
      const next = [...sel, id]
      if (next.length === 2) {
        setMoves((m) => m + 1)
        const [aId, bId] = next
        const a = deck.find((c) => c.id === aId)
        const b = deck.find((c) => c.id === bId)
        lockRef.current = true
        if (a && b && a.emoji === b.emoji) {
          setTimeout(() => {
            setDeck((d) => d.map((c) => (c.id === aId || c.id === bId ? { ...c, matched: true } : c)))
            setSelection([])
            lockRef.current = false
          }, 350)
        } else {
          setTimeout(() => {
            setDeck((d) => d.map((c) => (c.id === aId || c.id === bId ? { ...c, flipped: false } : c)))
            setSelection([])
            lockRef.current = false
          }, 600)
        }
      }
      return next.length === 2 ? [] : next
    })
  }

  const restart = (nextSize = size) => {
    setSize(nextSize)
    setDeck(makeDeck(nextSize.rows, nextSize.cols))
    setSelection([])
    setMoves(0)
    setIsRunning(false)
    setFinished(false)
    resetTimer()
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-slate-50 to-white p-4 text-slate-800 dark:from-slate-900 dark:to-slate-950 dark:text-slate-100">
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        <header className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/70 p-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/60 md:flex-row">
          <h1 className="text-center text-2xl font-extrabold tracking-tight md:text-3xl">
            Memory Match
            <span className="ml-2 text-base font-medium text-slate-500 dark:text-slate-400">({size.label})</span>
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <select
              value={size.id}
              onChange={(e) => restart(SIZES.find((s) => s.id === e.target.value) || SIZES[0])}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm outline-none transition focus:ring-2 focus:ring-indigo-400 dark:border-slate-700 dark:bg-slate-800"
            >
              {SIZES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
            <button
              onClick={() => restart(size)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium shadow-sm transition hover:-translate-y-0.5 hover:shadow focus:outline-none focus:ring-2 focus:ring-indigo-400 active:translate-y-0 dark:border-slate-700 dark:bg-slate-800"
            >
              Restart
            </button>
          </div>
        </header>

        <section className="grid gap-3 md:grid-cols-3">
          <div className="order-2 flex flex-col gap-3 md:order-1">
            <StatCard label="Time" value={formatTime(seconds)} />
            <StatCard label="Moves" value={moves} />
            <StatCard label="Matched" value={`${matchedPairs} / ${totalPairs}`} />
            <BestCard best={best} />
          </div>

          <div className="order-1 md:order-2 md:col-span-2">
            <div className="mx-auto grid max-w-[920px] gap-3 p-2" style={{ gridTemplateColumns: `repeat(${size.cols}, minmax(0, 1fr))` }}>
              {deck.map((card) => (
                <Card key={card.id} card={card} onFlip={flip} disabled={lockRef.current} />
              ))}
            </div>
          </div>
        </section>

        <AnimatePresence>
          {finished && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <h2 className="mb-2 text-center text-2xl font-bold">You Win! 🎉</h2>
                <p className="mb-4 text-center text-slate-600 dark:text-slate-300">
                  Time: <b>{formatTime(seconds)}</b> • Moves: <b>{moves}</b>
                </p>
                <div className="flex justify-center gap-2">
                  <button onClick={() => restart(size)} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium shadow-sm transition hover:-translate-y-0.5 hover:shadow focus:outline-none focus:ring-2 focus:ring-indigo-400 active:translate-y-0 dark:border-slate-700 dark:bg-slate-800">
                    Play Again
                  </button>
                  <button onClick={() => restart(SIZES[(SIZES.indexOf(size) + 1) % SIZES.length])} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-300">
                    Next Difficulty
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <footer className="mx-auto max-w-3xl text-center text-xs text-slate-500 dark:text-slate-400">
          <p>Tip: Toggle dark mode in your OS/Browser for a different vibe. Built with React + Tailwind + Framer Motion.</p>
        </footer>
      </div>
    </div>
  )
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  )
}

function BestCard({ best }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">Best (this difficulty)</p>
      {best ? (
        <p className="text-sm">
          Time <b>{formatTime(best.seconds)}</b> • Moves <b>{best.moves}</b>
        </p>
      ) : (
        <p className="text-sm italic text-slate-500">No best score yet — be the first!</p>
      )}
    </div>
  )
}
