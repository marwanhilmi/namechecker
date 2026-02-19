import { Effect } from "effect"
import { HttpClient, HttpClientRequest } from "effect/unstable/http"
import type { NameChecker } from "../types.ts"
import {
  InvalidResponseError,
  MissingCredentialError,
  RateLimitedError,
  UnauthorizedError,
  UnexpectedStatusError,
  toTransportError,
} from "../errors.ts"

export const TwitterChecker: NameChecker = {
  id: "twitter",
  name: "X",
  icon: "twitter",
  check: (name) =>
    Effect.gen(function* () {
      const profileUrl = `https://x.com/${name}`
      const token = typeof process !== "undefined" ? process.env.X_API_KEY : undefined

      if (!token) {
        return yield* Effect.fail(
          new MissingCredentialError({
            pluginId: "twitter",
            credential: "X_API_KEY",
            url: profileUrl,
            message: "No API key configured",
          }),
        )
      }

      const client = yield* HttpClient.HttpClient
      const request = HttpClientRequest.get(`https://api.x.com/2/users/by/username/${name}`).pipe(
        HttpClientRequest.setHeader("Authorization", `Bearer ${token}`),
        HttpClientRequest.appendUrlParam("user.fields", "created_at,description,public_metrics"),
      )
      const response = yield* client
        .execute(request)
        .pipe(Effect.mapError(toTransportError("twitter", "X API request failed", profileUrl)))

      if (response.status === 429) {
        return yield* Effect.fail(
          new RateLimitedError({
            pluginId: "twitter",
            status: response.status,
            url: profileUrl,
            message: "Rate limited — try again later",
          }),
        )
      }

      if (response.status === 401 || response.status === 403) {
        return yield* Effect.fail(
          new UnauthorizedError({
            pluginId: "twitter",
            status: response.status,
            url: profileUrl,
            message: "Invalid or unauthorized API key",
          }),
        )
      }

      if (response.status === 404) {
        return {
          available: true,
          url: profileUrl,
        }
      }

      if (response.status !== 200) {
        return yield* Effect.fail(
          new UnexpectedStatusError({
            pluginId: "twitter",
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
              pluginId: "twitter",
              url: profileUrl,
              message: "Invalid JSON response from X API",
              cause,
            }),
        ),
      )) as unknown
      if (typeof body !== "object" || body === null) {
        return yield* Effect.fail(
          new InvalidResponseError({
            pluginId: "twitter",
            url: profileUrl,
            message: "Malformed response from X API",
          }),
        )
      }

      const data = body as {
        data?: { username?: unknown; public_metrics?: { followers_count?: unknown } }
        errors?: Array<{ title?: unknown; detail?: unknown }>
      }

      if (data.data && typeof data.data.username === "string") {
        const followers = data.data.public_metrics?.followers_count
        const detail =
          typeof followers === "number" ? ` (${followers.toLocaleString()} followers)` : ""
        return {
          available: false,
          url: profileUrl,
          message: `@${data.data.username} is taken${detail}`,
        }
      }

      if (Array.isArray(data.errors)) {
        const notFound = data.errors.some(
          (e) =>
            (typeof e.title === "string" && e.title === "Not Found Error") ||
            (typeof e.detail === "string" && e.detail.includes("Could not find user")),
        )
        if (notFound) {
          return {
            available: true,
            url: profileUrl,
          }
        }
      }

      return yield* Effect.fail(
        new InvalidResponseError({
          pluginId: "twitter",
          url: profileUrl,
          message: "Unexpected response payload from X API",
        }),
      )
    }),
}
