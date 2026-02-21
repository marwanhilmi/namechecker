import { Console, Effect, Fiber, Option, Schedule, Stream } from "effect"
import { Argument, Command, Flag } from "effect/unstable/cli"
import { FetchHttpClient } from "effect/unstable/http"
import { NodeRuntime } from "@effect/platform-node"
import { NodeServices } from "@effect/platform-node"
import { checkAllStream, plugins } from "../../core/src/registry.ts"
import type { CheckResult } from "../../core/src/types.ts"

const SPINNER = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
const R = "\x1b[0m"
const BOLD = "\x1b[1m"
const DIM = "\x1b[2m"
const GREEN = "\x1b[32m"
const RED = "\x1b[31m"
const YELLOW = "\x1b[33m"
const CYAN = "\x1b[36m"
const ANSI_ESCAPE_PATTERN = /\x1b\[[0-9;?]*[ -/]*[@-~]/g

function formatResult(
  name: string,
  result: CheckResult,
  options?: { includeUrl?: boolean; includeDetail?: boolean },
): string {
  const includeUrl = options?.includeUrl ?? true
  const includeDetail = options?.includeDetail ?? true
  const pad = name.padEnd(16)
  if (result.available === true) {
    const url = includeUrl && result.url ? `  ${DIM}→ ${result.url}${R}` : ""
    return `  ${GREEN}✓${R} ${pad} ${GREEN}available${R}${url}`
  }
  if (result.available === false) {
    const detail = includeDetail && result.message ? `  ${DIM}(${result.message})${R}` : ""
    const url = includeUrl && result.url ? `  ${DIM}→ ${result.url}${R}` : ""
    return `  ${RED}✗${R} ${pad} ${RED}taken${R}${detail}${url}`
  }
  const detail = includeDetail && result.message ? `  ${DIM}(${result.message})${R}` : ""
  return `  ${YELLOW}?${R} ${pad} ${YELLOW}unknown${R}${detail}`
}

function lineRows(line: string, columns: number): number {
  const width = Math.max(1, columns)
  const visibleLength = line.replace(ANSI_ESCAPE_PATTERN, "").length
  return Math.max(1, Math.ceil(visibleLength / width))
}

const list = Command.make("list", {}, () =>
  Effect.gen(function* () {
    yield* Console.log("Available plugins:\n")
    for (const p of plugins) {
      yield* Console.log(`  ${p.id.padEnd(16)} ${p.name}`)
    }
  }),
).pipe(Command.withDescription("List available checker plugins"))

const check = Command.make(
  "check",
  {
    name: Argument.string("name").pipe(
      Argument.withDescription("Project name to check availability for"),
    ),
    services: Flag.string("services").pipe(
      Flag.withAlias("s"),
      Flag.withDescription("Comma-separated list of services (default: all)"),
      Flag.optional,
    ),
    vercelToken: Flag.string("vercel-token").pipe(
      Flag.withDescription("Vercel API token (or set VERCEL_TOKEN env var)"),
      Flag.optional,
    ),
    xApiKey: Flag.string("x-api-key").pipe(
      Flag.withDescription("X (Twitter) API key (or set X_API_KEY env var)"),
      Flag.optional,
    ),
  },
  (config) =>
    Effect.gen(function* () {
      Option.match(config.vercelToken, {
        onNone: () => {},
        onSome: (t) => {
          process.env.VERCEL_TOKEN = t
        },
      })
      Option.match(config.xApiKey, {
        onNone: () => {},
        onSome: (t) => {
          process.env.X_API_KEY = t
        },
      })

      const requiredEnv: Record<string, string> = {
        "vercel-domain": "VERCEL_TOKEN",
        twitter: "X_API_KEY",
      }

      const allIds = plugins.map((p) => p.id)
      const enabledIds = Option.match(config.services, {
        onNone: () => allIds,
        onSome: (s) => s.split(",").map((id) => id.trim()),
      }).filter((id) => {
        const envVar = requiredEnv[id]
        return !envVar || process.env[envVar]
      })

      const invalid = enabledIds.filter((id) => !allIds.includes(id))
      if (invalid.length > 0) {
        yield* Console.error(`Unknown services: ${invalid.join(", ")}`)
        yield* Console.error(`Available: ${allIds.join(", ")}`)
        return
      }

      const enabled = plugins.filter((p) => enabledIds.includes(p.id))
      const results = new Map<string, CheckResult>()
      const pending = new Set(enabledIds)
      let frame = 0
      let rendered = false
      let renderedRows = 0

      const render = () => {
        const s = SPINNER[frame++ % SPINNER.length]
        if (rendered && renderedRows > 0) process.stdout.write(`\x1b[${renderedRows}A`)
        rendered = true
        const columns = process.stdout.columns ?? 120
        let nextRows = 0
        const verbose = pending.size === 0
        for (const plugin of enabled) {
          const result = results.get(plugin.id)
          const line = pending.has(plugin.id)
            ? `  ${CYAN}${s}${R} ${plugin.name.padEnd(16)} ${DIM}checking…${R}`
            : formatResult(plugin.name, result!, {
                includeUrl: verbose,
                includeDetail: verbose,
              })
          process.stdout.write(`\x1b[2K${line}\n`)
          nextRows += lineRows(line, columns)
        }
        renderedRows = nextRows
      }

      process.stdout.write(
        `\n${BOLD}Checking "${config.name}"${R} ${DIM}across ${enabledIds.length} services${R}\n\n`,
      )

      const spinnerFiber = yield* Effect.sync(render).pipe(
        Effect.repeat(Schedule.spaced("80 millis")),
        Effect.forkDetach({ startImmediately: true }),
      )

      yield* Stream.runForEach(checkAllStream(config.name, enabledIds), (outcome) =>
        Effect.sync(() => {
          results.set(outcome.pluginId, outcome.result)
          pending.delete(outcome.pluginId)
        }),
      ).pipe(Effect.ensuring(Fiber.interrupt(spinnerFiber)))

      render()

      const avail = [...results.values()].filter((r) => r.available === true).length
      const taken = [...results.values()].filter((r) => r.available === false).length
      const unknown = results.size - avail - taken
      const shareUrl = `https://namechecker.dev/?q=${encodeURIComponent(config.name)}&plugins=${enabledIds.join(",")}`
      process.stdout.write(
        `\n${DIM}  ${avail} available · ${taken} taken · ${unknown} unknown${R}\n` +
          `${DIM}  Share → ${R}${CYAN}${shareUrl}${R}\n\n`,
      )
    }),
).pipe(Command.withDescription("Check name availability across services"))

const app = Command.make("namechecker").pipe(
  Command.withDescription("Check project name availability across services"),
  Command.withSubcommands([check, list]),
)

const program = Command.run(app, { version: "1.0.0" }).pipe(
  Effect.provide(FetchHttpClient.layer),
  Effect.provide(NodeServices.layer),
)

NodeRuntime.runMain(program)
