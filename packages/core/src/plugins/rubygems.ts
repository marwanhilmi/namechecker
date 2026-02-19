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
  icon: "package",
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
