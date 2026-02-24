import { Effect, Stream } from "effect"
import type { HttpClient } from "effect/unstable/http"
import type { CheckResult, NameChecker } from "./types.ts"
import type { PluginCheckError, PluginWireError } from "./errors.ts"
import { toPluginWireError } from "./errors.ts"
import { DomainChecker } from "./plugins/domain.ts"
import { GitHubChecker } from "./plugins/github.ts"
import { NpmChecker } from "./plugins/npm.ts"
import { TwitterChecker } from "./plugins/twitter.ts"
import { TwitterScrapeChecker } from "./plugins/twitter-scrape.ts"
import { VercelDomainChecker } from "./plugins/vercel-domain.ts"
import { CratesChecker } from "./plugins/crates.ts"
import { JsrChecker } from "./plugins/jsr.ts"
import { RubyGemsChecker } from "./plugins/rubygems.ts"
import { BlueskyChecker } from "./plugins/bluesky.ts"
import { PyPIChecker } from "./plugins/pypi.ts"

export const plugins: readonly NameChecker[] = [
  DomainChecker,
  VercelDomainChecker,
  GitHubChecker,
  NpmChecker,
  CratesChecker,
  JsrChecker,
  RubyGemsChecker,
  PyPIChecker,
  TwitterChecker,
  TwitterScrapeChecker,
  BlueskyChecker,
]

const failedResult = (error: PluginCheckError): CheckResult => ({
  available: null,
  url: error.url,
  message: error.message,
})

export interface PluginSuccess {
  readonly _tag: "Success"
  readonly pluginId: string
  readonly result: CheckResult
}

export interface PluginFailure {
  readonly _tag: "Failure"
  readonly pluginId: string
  readonly error: PluginWireError
  readonly result: CheckResult
}

export type PluginResult = PluginSuccess | PluginFailure

export const checkAllStream = (
  name: string,
  enabledIds: readonly string[],
): Stream.Stream<PluginResult, never, HttpClient.HttpClient> => {
  const enabled = plugins.filter((p) => enabledIds.includes(p.id))
  return Stream.mergeAll(
    enabled.map((plugin) =>
      Stream.fromEffect(
        plugin.check(name).pipe(
          Effect.map((result): PluginSuccess => ({ _tag: "Success", pluginId: plugin.id, result })),
          Effect.catch((error: PluginCheckError) =>
            Effect.succeed({
              _tag: "Failure",
              pluginId: plugin.id,
              error: toPluginWireError(error),
              result: failedResult(error),
            } satisfies PluginFailure),
          ),
        ),
      ),
    ),
    { concurrency: "unbounded" },
  )
}

export const checkAll = (
  name: string,
  enabledIds: readonly string[],
): Effect.Effect<Record<string, CheckResult>, never, HttpClient.HttpClient> =>
  Stream.runFold(
    checkAllStream(name, enabledIds),
    () => ({}) as Record<string, CheckResult>,
    (acc, outcome) => ({ ...acc, [outcome.pluginId]: outcome.result }),
  )

export const pluginMeta = plugins.map((p) => ({
  id: p.id,
  name: p.name,
  icon: p.icon,
  hidden: p.hidden ?? false,
}))
