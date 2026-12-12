// A short two-note alert made in the browser, so there is no sound file to load.
// Browsers only allow sound after the person has clicked or typed on the page.

const KEY = "admin-sound"
let audio: AudioContext | null = null

export const isSoundOn = () => localStorage.getItem(KEY) !== "0"
export const setSoundOn = (on: boolean) => localStorage.setItem(KEY, on ? "1" : "0")

/** Call from a click or key press, so later alerts are allowed to play. */
export function unlockSound() {
  audio ??= new AudioContext()
  if (audio.state === "suspended") audio.resume()
}

export function chime() {
  if (!isSoundOn() || !audio || audio.state !== "running") return
  const start = audio.currentTime
  // Played twice, so it is noticed in a busy room
  ;[880, 1175, 880, 1175].forEach((pitch, i) => {
    const at = start + i * 0.22 + (i > 1 ? 0.2 : 0)
    const tone = audio!.createOscillator()
    const volume = audio!.createGain()
    tone.frequency.value = pitch
    volume.gain.setValueAtTime(0.35, at)
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.2)
    tone.connect(volume).connect(audio!.destination)
    tone.start(at)
    tone.stop(at + 0.2)
  })
}
