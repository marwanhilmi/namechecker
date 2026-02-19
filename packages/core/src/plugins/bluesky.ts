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
  icon: "bluesky",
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
