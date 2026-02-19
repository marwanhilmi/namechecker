import { Effect } from "effect"
import { HttpClient, HttpClientRequest } from "effect/unstable/http"
import type { NameChecker } from "../types.ts"
import { RateLimitedError, UnexpectedStatusError, toTransportError } from "../errors.ts"

export const JsrChecker: NameChecker = {
  id: "jsr",
  name: "JSR",
  icon: "package",
  check: (name) =>
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient
      const webUrl = `https://jsr.io/@${name}`
      const request = HttpClientRequest.get(
        `https://jsr.io/api/scopes/${encodeURIComponent(name)}`,
      ).pipe(HttpClientRequest.setHeader("Accept", "application/json"))
      const response = yield* client
        .execute(request)
        .pipe(Effect.mapError(toTransportError("jsr", "JSR request failed", webUrl)))

      if (response.status === 429) {
        return yield* Effect.fail(
          new RateLimitedError({
            pluginId: "jsr",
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
          message: `scope @${name} is available`,
        }
      }

      if (response.status !== 200) {
        return yield* Effect.fail(
          new UnexpectedStatusError({
            pluginId: "jsr",
            status: response.status,
            url: webUrl,
            message: `Unexpected status ${response.status}`,
          }),
        )
      }

      return {
        available: false,
        url: webUrl,
        message: `scope @${name} is taken`,
      }
    }),
}
