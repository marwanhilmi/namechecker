import { Effect } from "effect"
import { HttpClient } from "effect/unstable/http"
import type { NameChecker } from "../types.ts"
import {
  InvalidResponseError,
  RateLimitedError,
  UnexpectedStatusError,
  toTransportError,
} from "../errors.ts"

export const GitHubChecker: NameChecker = {
  id: "github",
  name: "GitHub",
  icon: "github",
  check: (name) =>
    Effect.gen(function* () {
      const profileUrl = `https://github.com/${name}`
      const client = yield* HttpClient.HttpClient
      const response = yield* client
        .get(`https://api.github.com/users/${name}`)
        .pipe(Effect.mapError(toTransportError("github", "GitHub request failed", profileUrl)))

      if (response.status === 404) {
        return {
          available: true,
          url: profileUrl,
        }
      }

      if (response.status === 403) {
        return yield* Effect.fail(
          new RateLimitedError({
            pluginId: "github",
            status: response.status,
            url: profileUrl,
            message: "Rate limited",
          }),
        )
      }

      if (response.status !== 200) {
        return yield* Effect.fail(
          new UnexpectedStatusError({
            pluginId: "github",
            status: response.status,
            url: profileUrl,
            message: `Unexpected status ${response.status}`,
          }),
        )
      }

      const body = (yield* response.json.pipe(
        Effect.mapError(
          (cause) =>
            new InvalidResponseError({
              pluginId: "github",
              url: profileUrl,
              message: "Invalid JSON response from GitHub",
              cause,
            }),
        ),
      )) as unknown
      if (typeof body !== "object" || body === null) {
        return yield* Effect.fail(
          new InvalidResponseError({
            pluginId: "github",
            url: profileUrl,
            message: "Malformed response from GitHub",
          }),
        )
      }

      const data = body as { type?: unknown; login?: unknown }
      const kind = data.type === "Organization" ? "org" : "user"
      const login = typeof data.login === "string" ? data.login : name

      return {
        available: false,
        url: profileUrl,
        message: `${kind} "${login}" exists`,
      }
    }),
}
