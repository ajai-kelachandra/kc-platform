"use client"

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react"
import type { RealtimeChannel } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/client"
import { forgetTables } from "@/lib/tables-feed"

type Listener = { changed: () => void; status: () => void }
type Shared = { channel: RealtimeChannel | null; listeners: Set<Listener>; live: boolean; timer?: ReturnType<typeof setTimeout> }

// One connection per topic, shared by every part of the screen that listens to it
const topics = new Map<string, Shared>()

function open(topic: string) {
  const entry: Shared = { channel: null, listeners: new Set(), live: false }
  topics.set(topic, entry)
  const db = createClient()
  const isPrivate = topic.startsWith("restaurant:")
  const setLive = (on: boolean) => {
    entry.live = on
    entry.listeners.forEach((l) => l.status())
  }

  const connect = async () => {
    // A private channel needs the signed-in user's token before it joins
    if (isPrivate) await db.realtime.setAuth()
    if (topics.get(topic) !== entry) return // Closed while waiting
    entry.channel = db
      .channel(topic, { config: { private: isPrivate } })
      .on("broadcast", { event: "changed" }, () => {
        // One action can change several rows, so signals close together become one reload
        clearTimeout(entry.timer)
        entry.timer = setTimeout(() => {
          forgetTables()
          setLive(true)
          entry.listeners.forEach((l) => l.changed())
        }, 300)
      })
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") setLive(false)
      })
  }
  void connect().catch(() => {}) // Without a connection the screens keep checking by themselves
  return entry
}

/**
 * Calls `onChange` when the database signals a change on this topic.
 * Returns true only after a signal has arrived on a connection that is still up, so a screen
 * slows its own checking only once live updates are known to work.
 */
export function useLive(topic: string | null, onChange: () => unknown) {
  const latest = useRef(onChange)
  useEffect(() => {
    latest.current = onChange
  })

  const subscribe = useCallback(
    (status: () => void) => {
      if (!topic) return () => {}
      const entry = topics.get(topic) ?? open(topic)
      const listener: Listener = { changed: () => void latest.current(), status }
      entry.listeners.add(listener)
      return () => {
        entry.listeners.delete(listener)
        if (entry.listeners.size) return
        clearTimeout(entry.timer)
        topics.delete(topic)
        if (entry.channel) void createClient().removeChannel(entry.channel)
      }
    },
    [topic]
  )

  return useSyncExternalStore(subscribe, () => !!topic && !!topics.get(topic)?.live, () => false)
}
