import type { Effect } from "effect"
import type { HttpClient } from "effect/unstable/http"
import type { PluginCheckError } from "./errors.ts"

export interface SubResult {
  readonly label: string
  readonly available: boolean | null
  readonly url: string
}

export interface CheckResult {
  readonly available: boolean | null
  readonly url?: string
  readonly message?: string
  readonly subs?: readonly SubResult[]
}

export interface NameChecker {
  readonly id: string
  readonly name: string
  readonly icon: `<svg${string}</svg>`
  readonly hidden?: boolean
  readonly check: (
    name: string,
  ) => Effect.Effect<CheckResult, PluginCheckError, HttpClient.HttpClient>
}
