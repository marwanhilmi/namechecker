import { Effect } from "effect"
import { HttpClient } from "effect/unstable/http"
import type { NameChecker } from "../types.ts"
import {
  InvalidResponseError,
  RateLimitedError,
  UnexpectedStatusError,
  toTransportError,
} from "../errors.ts"
export const RubyGemsChecker: NameChecker = {
  id: "rubygems",
  name: "RubyGems",
  icon: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M7.81 7.9l-2.97 2.95 7.19 7.18 2.96-2.95 4.22-4.23-2.96-2.96v-.01H7.8zM12 0L1.53 6v12L12 24l10.47-6V6L12 0zm8.47 16.85L12 21.73l-8.47-4.88V7.12L12 2.24l8.47 4.88v9.73z'/></svg>",
  check: (name) =>
    Effect.gen(function* () {
      const webUrl = `https://rubygems.org/gems/${name}`
      const client = yield* HttpClient.HttpClient
      const response = yield* client
        .get(`https://rubygems.org/api/v1/gems/${encodeURIComponent(name)}.json`)
        .pipe(Effect.mapError(toTransportError("rubygems", "RubyGems request failed", webUrl)))

      if (response.status === 429) {
        return yield* Effect.fail(
          new RateLimitedError({
            pluginId: "rubygems",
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
            pluginId: "rubygems",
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
              pluginId: "rubygems",
              url: webUrl,
              message: "Invalid JSON response from RubyGems",
              cause,
            }),
        ),
      )) as unknown
      if (typeof body !== "object" || body === null) {
        return yield* Effect.fail(
          new InvalidResponseError({
            pluginId: "rubygems",
            url: webUrl,
            message: "Malformed response from RubyGems",
          }),
        )
      }

      const downloads = (body as { downloads?: unknown }).downloads
      const detail =
        typeof downloads === "number" ? ` (${downloads.toLocaleString()} downloads)` : ""

      return {
        available: false,
        url: webUrl,
        message: `gem exists${detail}`,
      }
    }),
}
