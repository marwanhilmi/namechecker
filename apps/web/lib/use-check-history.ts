"use client"

import { useCallback, useEffect, useState } from "react"
import type { CheckResult } from "./use-streaming-check"

export interface HistoryEntry {
  id: string
  name: string
  timestamp: number
  results: Record<string, CheckResult>
  enabledPlugins: string[]
}

const STORAGE_KEY = "namechecker:history"
const MAX_ENTRIES = 50

function load(): HistoryEntry[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as HistoryEntry[]
  } catch {}
  return []
}

function save(entries: HistoryEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
}

export function useCheckHistory() {
  const [entries, setEntries] = useState<HistoryEntry[]>(() => load())

  useEffect(() => {
    save(entries)
  }, [entries])

  const add = useCallback((entry: Omit<HistoryEntry, "id" | "timestamp">) => {
    setEntries((prev) => {
      const next: HistoryEntry = {
        ...entry,
        id: crypto.randomUUID(),
        timestamp: Date.now(),
      }
      return [next, ...prev].slice(0, MAX_ENTRIES)
    })
  }, [])

  const remove = useCallback((id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id))
  }, [])

  const clear = useCallback(() => {
    setEntries([])
  }, [])

  return { entries, add, remove, clear }
}
