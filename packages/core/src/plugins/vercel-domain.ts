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
  name: "Domain (Vercel)",
  icon: "vercel",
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
