"use client"

import { useCallback, useRef, useState } from "react"
import { Effect, Stream } from "effect"

export interface SubResult {
  label: string
  available: boolean | null
  url: string
}

export interface CheckResult {
  available: boolean | null
  url?: string
  message?: string
  subs?: readonly SubResult[]
}

interface StreamState {
  results: Record<string, CheckResult>
  pluginErrors: Record<string, PluginWireError>
  pending: Set<string>
  total: number
  completed: number
  isLoading: boolean
  error: string | null
}

interface PluginWireError {
  _tag: string
  message: string
  status?: number
  credential?: string
}

interface PluginSuccess {
  _tag: "Success"
  pluginId: string
  result: CheckResult
}

interface PluginFailure {
  _tag: "Failure"
  pluginId: string
  result: CheckResult
  error: PluginWireError
}

type PluginOutcome = PluginSuccess | PluginFailure

async function* readNdjson(response: Response, signal: AbortSignal): AsyncIterable<PluginOutcome> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ""

  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split("\n")
      buffer = lines.pop()!
      for (const line of lines) {
        if (line.trim()) {
          yield JSON.parse(line)
        }
      }
    }
    if (buffer.trim()) {
      yield JSON.parse(buffer.trim())
    }
  } finally {
    reader.releaseLock()
  }
}

export function useStreamingCheck() {
  const [state, setState] = useState<StreamState>({
    results: {},
    pluginErrors: {},
    pending: new Set(),
    total: 0,
    completed: 0,
    isLoading: false,
    error: null,
  })

  const abortRef = useRef<AbortController | null>(null)

  const check = useCallback((name: string, enabledIds: string[]) => {
    abortRef.current?.abort()
    const abort = new AbortController()
    abortRef.current = abort

    const pending = new Set(enabledIds)
    setState({
      results: {},
      pluginErrors: {},
      pending,
      total: enabledIds.length,
      completed: 0,
      isLoading: true,
      error: null,
    })

    const program = Effect.gen(function* () {
      const response = yield* Effect.tryPromise({
        try: () =>
          fetch("/api/check", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, plugins: enabledIds }),
            signal: abort.signal,
          }),
        catch: () => new Error("Network error"),
      })

      if (!response.ok) {
        const data = yield* Effect.tryPromise({
          try: () => response.json() as Promise<{ error?: string }>,
          catch: () => new Error("Failed to parse error"),
        })
        return yield* Effect.fail(new Error(data.error ?? "Request failed"))
      }

      const ndjson = Stream.fromAsyncIterable(
        readNdjson(response, abort.signal),
        (err) => err as Error,
      )

      yield* Stream.runForEach(ndjson, (outcome) =>
        Effect.sync(() => {
          setState((prev) => {
            const next = new Set(prev.pending)
            next.delete(outcome.pluginId)
            return {
              ...prev,
              results: { ...prev.results, [outcome.pluginId]: outcome.result },
              pluginErrors:
                outcome._tag === "Failure"
                  ? { ...prev.pluginErrors, [outcome.pluginId]: outcome.error }
                  : prev.pluginErrors,
              pending: next,
              completed: prev.completed + 1,
            }
          })
        }),
      )
    }).pipe(
      Effect.catch((err) =>
        Effect.sync(() => {
          if (!abort.signal.aborted) {
            setState((prev) => ({
              ...prev,
              error: err instanceof Error ? err.message : "Something went wrong.",
            }))
          }
        }),
      ),
      Effect.catchCause(() =>
        Effect.sync(() => {
          if (!abort.signal.aborted) {
            setState((prev) => ({ ...prev, error: "Something went wrong." }))
          }
        }),
      ),
      Effect.ensuring(
        Effect.sync(() => {
          setState((prev) => ({ ...prev, isLoading: false, pending: new Set() }))
        }),
      ),
    )

    void Effect.runPromise(program)
  }, [])

  return { ...state, check }
}
