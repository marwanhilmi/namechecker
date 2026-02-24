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
  icon: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z'/></svg>",
  hidden: true,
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
