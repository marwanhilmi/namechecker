import { Effect } from "effect"
import { HttpClient } from "effect/unstable/http"
import type { NameChecker, CheckResult, SubResult } from "../types.ts"

const TLDS = ["com", "net", "org", "io", "dev", "app", "co", "ai"] as const

const checkTld = (name: string, tld: string) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient
    const domain = `${name}.${tld}`
    const response = yield* client.get(`https://rdap.org/domain/${domain}`)
    const available = response.status === 404 ? true : response.status === 200 ? false : null
    return {
      label: `.${tld}`,
      available,
      url: `https://${domain}`,
    } satisfies SubResult
  }).pipe(
    Effect.catch(() =>
      Effect.succeed({
        label: `.${tld}`,
        available: null as boolean | null,
        url: `https://${name}.${tld}`,
      } satisfies SubResult),
    ),
  )

export const DomainChecker: NameChecker = {
  id: "domain",
  name: "Domain",
  icon: "globe",
  check: (name) =>
    Effect.gen(function* () {
      const subs = yield* Effect.forEach(TLDS, (tld) => checkTld(name, tld), {
        concurrency: "unbounded",
      })

      const availCount = subs.filter((r) => r.available === true).length
      const takenCount = subs.filter((r) => r.available === false).length
      const unknownCount = subs.filter((r) => r.available === null).length

      const available =
        takenCount === 0 && unknownCount === 0
          ? true
          : availCount === 0 && unknownCount === 0
            ? false
            : unknownCount > 0
              ? null
              : false

      return {
        available,
        url: `https://${name}.com`,
        message:
          `${availCount} available, ${takenCount} taken` +
          (unknownCount > 0 ? `, ${unknownCount} unknown` : ""),
        subs,
      } satisfies CheckResult
    }),
}
