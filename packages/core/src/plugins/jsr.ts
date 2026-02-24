import { Effect } from "effect"
import { HttpClient, HttpClientRequest } from "effect/unstable/http"
import type { NameChecker } from "../types.ts"
import { RateLimitedError, UnexpectedStatusError, toTransportError } from "../errors.ts"
export const JsrChecker: NameChecker = {
  id: "jsr",
  name: "JSR",
  icon: "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M3.692 5.538v3.693H0v7.384h7.385v1.847h12.923v-3.693H24V7.385h-7.385V5.538Zm1.846 1.847h1.847v7.384H1.846v-3.692h1.846v1.846h1.846zm3.693 0h5.538V9.23h-3.692v1.846h3.692v5.538H9.231V14.77h3.692v-1.846H9.231Zm7.384 1.846h5.539v3.692h-1.846v-1.846h-1.846v5.538h-1.847z'/></svg>",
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
