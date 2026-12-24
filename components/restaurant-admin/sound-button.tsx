"use client"

import { useEffect, useState } from "react"
import { Volume2, VolumeX } from "lucide-react"
import { chime, isSoundOn, setSoundOn, unlockSound } from "@/lib/chime"

/** The alert sound setting. Call it once and share the result, so every control shows the same state. */
export function useAlertSound() {
  const [on, setOn] = useState(true)

  useEffect(() => {
    setOn(isSoundOn())
    // The first click or key press anywhere allows the sound
    document.addEventListener("pointerdown", unlockSound)
    document.addEventListener("keydown", unlockSound)
    return () => {
      document.removeEventListener("pointerdown", unlockSound)
      document.removeEventListener("keydown", unlockSound)
    }
  }, [])

  const toggle = () => {
    setSoundOn(!on)
    setOn(!on)
    unlockSound()
    // A moment for the browser to start the sound
    if (!on) setTimeout(chime, 100)
  }

  return { on, toggle }
}

/** Turns the alert sound on or off. Turning it on plays it once as a check. */
export function SoundButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const label = on ? "Alert sound is on" : "Alert sound is off"
  return (
    <button onClick={onToggle} title={label} aria-label={label} aria-pressed={on} className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/55 text-zinc-700 hover:bg-white">
      {on ? <Volume2 className="h-4 w-4" strokeWidth={1.75} /> : <VolumeX className="h-4 w-4 text-red-600" strokeWidth={1.75} />}
    </button>
  )
}
