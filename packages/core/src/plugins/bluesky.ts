import { Effect } from "effect"
import { HttpClient, HttpClientRequest } from "effect/unstable/http"
import type { NameChecker } from "../types.ts"
import {
  InvalidResponseError,
  RateLimitedError,
  UnexpectedStatusError,
  toTransportError,
} from "../errors.ts"
const RESOLVE_HANDLE_URL = "https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle"

export const BlueskyChecker: NameChecker = {
  id: "bluesky",
  name: "Bluesky",
  icon: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M5.202 2.857C7.954 4.922 10.913 9.11 12 11.358c1.087-2.247 4.046-6.436 6.798-8.501C20.783 1.366 24 .213 24 3.883c0 .732-.42 6.156-.667 7.037-.856 3.061-3.978 3.842-6.755 3.37 4.854.826 6.089 3.562 3.422 6.299-5.065 5.196-7.28-1.304-7.847-2.97-.104-.305-.152-.448-.153-.327 0-.121-.05.022-.153.327-.568 1.666-2.782 8.166-7.847 2.97-2.667-2.737-1.432-5.473 3.422-6.3-2.777.473-5.899-.308-6.755-3.369C.42 10.04 0 4.615 0 3.883c0-3.67 3.217-2.517 5.202-1.026'/></svg>",
  check: (name) =>
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient
      const handle = `${name}.bsky.social`
      const profileUrl = `https://bsky.app/profile/${handle}`
      const request = HttpClientRequest.get(RESOLVE_HANDLE_URL).pipe(
        HttpClientRequest.appendUrlParam("handle", handle),
      )
      const response = yield* client
        .execute(request)
        .pipe(
          Effect.mapError(
            toTransportError("bluesky", "Bluesky handle resolution request failed", profileUrl),
          ),
        )

      if (response.status === 429) {
        return yield* Effect.fail(
          new RateLimitedError({
            pluginId: "bluesky",
            status: response.status,
            url: profileUrl,
            message: "Rate limited - try again later",
          }),
        )
      }

      if (response.status === 200) {
        const body = (yield* response.json.pipe(
          Effect.mapError(
            (cause) =>
              new InvalidResponseError({
                pluginId: "bluesky",
                url: profileUrl,
                message: "Invalid JSON response from Bluesky",
                cause,
              }),
          ),
        )) as unknown
        if (
          typeof body !== "object" ||
          body === null ||
          typeof (body as { did?: unknown }).did !== "string"
        ) {
          return yield* Effect.fail(
            new InvalidResponseError({
              pluginId: "bluesky",
              url: profileUrl,
              message: "Malformed response from Bluesky",
            }),
          )
        }
        const did = (body as { did: string }).did
        return {
          available: false,
          url: profileUrl,
          message: `@${handle} is taken (${did})`,
        }
      }

      if (response.status === 400 || response.status === 404) {
        const text = (yield* response.text.pipe(
          Effect.mapError(
            (cause) =>
              new InvalidResponseError({
                pluginId: "bluesky",
                url: profileUrl,
                message: "Invalid text response from Bluesky",
                cause,
              }),
          ),
        )).toLowerCase()
        const notFound = text.includes("unable to resolve handle") || text.includes("not found")

        if (notFound) {
          return {
            available: true,
            url: profileUrl,
          }
        }
      }

      return yield* Effect.fail(
        new UnexpectedStatusError({
          pluginId: "bluesky",
          status: response.status,
          url: profileUrl,
          message: `Unexpected status ${response.status}`,
        }),
      )
    }),
}
