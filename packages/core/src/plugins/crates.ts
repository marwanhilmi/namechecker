import { Effect } from "effect"
import { HttpClient, HttpClientRequest } from "effect/unstable/http"
import type { NameChecker } from "../types.ts"
import {
  InvalidResponseError,
  RateLimitedError,
  UnexpectedStatusError,
  toTransportError,
} from "../errors.ts"

export const CratesChecker: NameChecker = {
  id: "crates",
  name: "crates.io",
  icon: "package",
  check: (name) =>
    Effect.gen(function* () {
      const webUrl = `https://crates.io/crates/${name}`
      const client = yield* HttpClient.HttpClient
      const request = HttpClientRequest.get(
        `https://crates.io/api/v1/crates/${encodeURIComponent(name)}`,
      ).pipe(HttpClientRequest.setHeader("User-Agent", "namechecker/0.1.0 (https://github.com)"))
      const response = yield* client
        .execute(request)
        .pipe(Effect.mapError(toTransportError("crates", "crates.io request failed", webUrl)))

      if (response.status === 429) {
        return yield* Effect.fail(
          new RateLimitedError({
            pluginId: "crates",
            status: response.status,
            url: webUrl,
            message: "Rate limited - try again later",
          }),
        )
      }

      if (response.status === 404) {
        return {
          available: true,
          url: webUrl,
        }
      }

      if (response.status !== 200) {
        return yield* Effect.fail(
          new UnexpectedStatusError({
            pluginId: "crates",
            status: response.status,
            url: webUrl,
            message: `Unexpected status ${response.status}`,
          }),
        )
      }

      const body = (yield* response.json.pipe(
        Effect.mapError(
          (cause) =>
            new InvalidResponseError({
              pluginId: "crates",
              url: webUrl,
              message: "Invalid JSON response from crates.io",
              cause,
            }),
        ),
      )) as unknown
      if (typeof body !== "object" || body === null) {
        return yield* Effect.fail(
          new InvalidResponseError({
            pluginId: "crates",
            url: webUrl,
            message: "Malformed response from crates.io",
          }),
        )
      }

      const downloads = (body as { crate?: { downloads?: unknown } }).crate?.downloads
      const detail =
        typeof downloads === "number" ? ` (${downloads.toLocaleString()} downloads)` : ""

      return {
        available: false,
        url: webUrl,
        message: `crate exists${detail}`,
      }
    }),
}
