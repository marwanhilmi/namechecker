import { Effect } from "effect"
import { HttpClient, HttpClientRequest } from "effect/unstable/http"
import type { NameChecker, CheckResult, SubResult } from "../types.ts"
import {
  InvalidResponseError,
  MissingCredentialError,
  RateLimitedError,
  UnauthorizedError,
  UnexpectedStatusError,
  toTransportError,
} from "../errors.ts"

const TLDS = ["com", "net", "org", "io", "dev", "app", "co", "ai"] as const

export const VercelDomainChecker: NameChecker = {
  id: "vercel-domain",
  name: "Domain (via Vercel API)",
  icon: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z'/></svg>",
  check: (name) =>
    Effect.gen(function* () {
      const profileUrl = `https://${name}.com`
      const token = typeof process !== "undefined" ? process.env.VERCEL_TOKEN : undefined

      if (!token) {
        return yield* Effect.fail(
          new MissingCredentialError({
            pluginId: "vercel-domain",
            credential: "VERCEL_TOKEN",
            url: profileUrl,
            message: "No VERCEL_TOKEN configured",
          }),
        )
      }

      const client = yield* HttpClient.HttpClient
      const domains = TLDS.map((tld) => `${name}.${tld}`)
      const request = HttpClientRequest.post(
        "https://api.vercel.com/v1/registrar/domains/availability",
      ).pipe(
        HttpClientRequest.setHeader("Authorization", `Bearer ${token}`),
        HttpClientRequest.bodyJsonUnsafe({ domains }),
      )
      const response = yield* client
        .execute(request)
        .pipe(
          Effect.mapError(
            toTransportError(
              "vercel-domain",
              "Vercel domain availability request failed",
              profileUrl,
            ),
          ),
        )

      if (response.status === 429) {
        return yield* Effect.fail(
          new RateLimitedError({
            pluginId: "vercel-domain",
            status: response.status,
            url: profileUrl,
            message: "Rate limited — try again later",
          }),
        )
      }

      if (response.status === 401 || response.status === 403) {
        return yield* Effect.fail(
          new UnauthorizedError({
            pluginId: "vercel-domain",
            status: response.status,
            url: profileUrl,
            message: "Invalid or unauthorized Vercel token",
          }),
        )
      }

      if (response.status !== 200) {
        return yield* Effect.fail(
          new UnexpectedStatusError({
            pluginId: "vercel-domain",
            status: response.status,
            url: profileUrl,
            message: `Unexpected status ${response.status}`,
          }),
        )
      }

      const body = (yield* response.json.pipe(
        Effect.mapError(
          (cause) =>
            new InvalidResponseError({
              pluginId: "vercel-domain",
              url: profileUrl,
              message: "Invalid JSON response from Vercel API",
              cause,
            }),
        ),
      )) as unknown
      if (typeof body !== "object" || body === null || !Array.isArray((body as any).results)) {
        return yield* Effect.fail(
          new InvalidResponseError({
            pluginId: "vercel-domain",
            url: profileUrl,
            message: "Malformed response from Vercel API",
          }),
        )
      }

      const subs: SubResult[] = []
      for (const item of (body as { results: Array<{ domain?: unknown; available?: unknown }> })
        .results) {
        if (typeof item.domain !== "string" || typeof item.available !== "boolean") {
          return yield* Effect.fail(
            new InvalidResponseError({
              pluginId: "vercel-domain",
              url: profileUrl,
              message: "Malformed domain item in Vercel API response",
            }),
          )
        }
        const tld = item.domain.split(".").slice(1).join(".")
        subs.push({
          label: `.${tld}`,
          available: item.available,
          url: `https://${item.domain}`,
        })
      }

      if (subs.length === 0) {
        return yield* Effect.fail(
          new InvalidResponseError({
            pluginId: "vercel-domain",
            url: profileUrl,
            message: "Empty domain results from Vercel API",
          }),
        )
      }

      const availCount = subs.filter((r) => r.available === true).length
      const takenCount = subs.filter((r) => r.available === false).length

      return {
        available: takenCount === 0 ? true : availCount === 0 ? false : false,
        url: profileUrl,
        message: `${availCount} available, ${takenCount} taken`,
        subs,
      } satisfies CheckResult
    }),
}
