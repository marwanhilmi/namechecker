import { Effect } from "effect"
import { HttpClient } from "effect/unstable/http"
import type { NameChecker } from "../types.ts"
import {
  InvalidResponseError,
  RateLimitedError,
  UnexpectedStatusError,
  toTransportError,
} from "../errors.ts"

export const PyPIChecker: NameChecker = {
  id: "pypi",
  name: "PyPI",
  icon: "package",
  check: (name) =>
    Effect.gen(function* () {
      const webUrl = `https://pypi.org/project/${name}/`
      const client = yield* HttpClient.HttpClient
      const response = yield* client
        .get(`https://pypi.org/pypi/${encodeURIComponent(name)}/json`)
        .pipe(Effect.mapError(toTransportError("pypi", "PyPI request failed", webUrl)))

      if (response.status === 429) {
        return yield* Effect.fail(
          new RateLimitedError({
            pluginId: "pypi",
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
            pluginId: "pypi",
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
              pluginId: "pypi",
              url: webUrl,
              message: "Invalid JSON response from PyPI",
              cause,
            }),
        ),
      )) as unknown
      if (typeof body !== "object" || body === null) {
        return yield* Effect.fail(
          new InvalidResponseError({
            pluginId: "pypi",
            url: webUrl,
            message: "Malformed response from PyPI",
          }),
        )
      }
      const summary = (body as { info?: { summary?: unknown } }).info?.summary

      return {
        available: false,
        url: webUrl,
        message: typeof summary === "string" && summary.length > 0 ? summary : "package exists",
      }
    }),
}
