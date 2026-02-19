import { Effect } from "effect"
import { HttpClient } from "effect/unstable/http"
import type { NameChecker } from "../types.ts"
import {
  InvalidResponseError,
  RateLimitedError,
  UnexpectedStatusError,
  toTransportError,
} from "../errors.ts"

export const TwitterScrapeChecker: NameChecker = {
  id: "twitter-scrape",
  name: "X",
  icon: "twitter",
  check: (name) =>
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient
      const url = `https://syndication.twitter.com/srv/timeline-profile/screen-name/${name}`
      const profileUrl = `https://x.com/${name}`
      const response = yield* client
        .get(url)
        .pipe(
          Effect.mapError(
            toTransportError("twitter-scrape", "Twitter syndication request failed", profileUrl),
          ),
        )

      if (response.status === 429) {
        return yield* Effect.fail(
          new RateLimitedError({
            pluginId: "twitter-scrape",
            status: response.status,
            url: profileUrl,
            message: "Rate limited — try again later",
          }),
        )
      }

      if (response.status !== 200) {
        return yield* Effect.fail(
          new UnexpectedStatusError({
            pluginId: "twitter-scrape",
            status: response.status,
            url: profileUrl,
            message: `Unexpected status ${response.status}`,
          }),
        )
      }

      const html = yield* response.text.pipe(
        Effect.mapError(
          (cause) =>
            new InvalidResponseError({
              pluginId: "twitter-scrape",
              url: profileUrl,
              message: "Invalid response body from Twitter syndication endpoint",
              cause,
            }),
        ),
      )
      const hasResults = html.includes('"hasResults":true')

      if (hasResults) {
        return {
          available: false,
          url: profileUrl,
          message: `@${name} is taken`,
        }
      }

      return {
        available: true,
        url: profileUrl,
      }
    }),
}
