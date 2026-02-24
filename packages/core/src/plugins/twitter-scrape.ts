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
  icon: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z'/></svg>",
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
