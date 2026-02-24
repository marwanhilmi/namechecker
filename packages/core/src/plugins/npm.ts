import { Effect } from "effect"
import { HttpClient } from "effect/unstable/http"
import type { NameChecker, SubResult } from "../types.ts"
const isTakenStatus = (status: number): boolean =>
  status === 200 || status === 301 || status === 302 || status === 307 || status === 308

interface SubProbe {
  readonly sub: SubResult
  readonly unknownReason?: string
}

const checkPackage = (client: HttpClient.HttpClient, name: string) =>
  Effect.gen(function* () {
    const response = yield* client.get(`https://registry.npmjs.org/${name}`)
    const available = response.status === 404 ? true : response.status === 200 ? false : null
    return {
      sub: {
        label: `package: ${name}`,
        available,
        url: `https://www.npmjs.com/package/${name}`,
      } satisfies SubResult,
      unknownReason: available === null ? `package status ${response.status}` : undefined,
    } satisfies SubProbe
  }).pipe(
    Effect.catch(() =>
      Effect.succeed({
        sub: {
          label: `package: ${name}`,
          available: null,
          url: `https://www.npmjs.com/package/${name}`,
        } satisfies SubResult,
        unknownReason: "package request failed",
      } satisfies SubProbe),
    ),
  )

const checkOrg = (client: HttpClient.HttpClient, name: string) =>
  Effect.gen(function* () {
    const response = yield* client.get(`https://registry.npmjs.org/-/org/${name}/user`)
    let available: boolean | null
    let unknownReason: string | undefined

    if (response.status === 404) {
      available = true
    } else if (response.status === 200) {
      available = false
    } else {
      available = null
      unknownReason = `scope org status ${response.status}`
    }

    return {
      sub: {
        label: `scope: @${name}`,
        available,
        url: `https://www.npmjs.com/org/${name}`,
      } satisfies SubResult,
      unknownReason,
    } satisfies SubProbe
  }).pipe(
    Effect.catch(() =>
      Effect.succeed({
        sub: {
          label: `scope: @${name}`,
          available: null,
          url: `https://www.npmjs.com/org/${name}`,
        } satisfies SubResult,
        unknownReason: "scope request failed",
      } satisfies SubProbe),
    ),
  )

export const NpmChecker: NameChecker = {
  id: "npm",
  name: "npm",
  icon: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M1.763 0C.786 0 0 .786 0 1.763v20.474C0 23.214.786 24 1.763 24h20.474c.977 0 1.763-.786 1.763-1.763V1.763C24 .786 23.214 0 22.237 0zM5.13 5.323l13.837.019-.009 13.836h-3.464l.01-10.382h-3.456L12.04 19.17H5.113z'/></svg>",
  check: (name) =>
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient
      const [pkgProbe, orgProbe] = yield* Effect.forEach(
        [checkPackage(client, name), checkOrg(client, name)],
        (e) => e,
        { concurrency: "unbounded" },
      )
      const pkg = pkgProbe.sub
      const org = orgProbe.sub

      const availCount = [pkg, org].filter((r) => r.available === true).length
      const takenCount = [pkg, org].filter((r) => r.available === false).length
      const unknownCount = [pkg, org].filter((r) => r.available === null).length
      const unknownReasons = [pkgProbe.unknownReason, orgProbe.unknownReason].filter(
        (reason): reason is string => reason !== undefined,
      )

      const available =
        takenCount > 0 ? false : availCount > 0 ? true : unknownCount > 0 ? null : false

      return {
        available,
        url: `https://www.npmjs.com/package/${name}`,
        message:
          `${availCount} available, ${takenCount} taken` +
          (unknownCount > 0 ? `, ${unknownCount} unknown` : "") +
          (unknownReasons.length > 0 ? ` (${unknownReasons.join("; ")})` : ""),
        subs: [pkg, org],
      }
    }),
}
