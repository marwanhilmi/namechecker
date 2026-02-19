import { Data } from "effect"
import type { HttpClientError } from "effect/unstable/http"

export class MissingCredentialError extends Data.TaggedError("MissingCredentialError")<{
  readonly pluginId: string
  readonly credential: string
  readonly message: string
  readonly url?: string
}> {}

export class RateLimitedError extends Data.TaggedError("RateLimitedError")<{
  readonly pluginId: string
  readonly status: number
  readonly message: string
  readonly url?: string
}> {}

export class UnauthorizedError extends Data.TaggedError("UnauthorizedError")<{
  readonly pluginId: string
  readonly status: number
  readonly message: string
  readonly url?: string
}> {}

export class UnexpectedStatusError extends Data.TaggedError("UnexpectedStatusError")<{
  readonly pluginId: string
  readonly status: number
  readonly message: string
  readonly url?: string
}> {}

export class InvalidResponseError extends Data.TaggedError("InvalidResponseError")<{
  readonly pluginId: string
  readonly message: string
  readonly url?: string
  readonly cause?: unknown
}> {}

export class UpstreamTransportError extends Data.TaggedError("UpstreamTransportError")<{
  readonly pluginId: string
  readonly message: string
  readonly url?: string
  readonly cause?: unknown
}> {}

export type PluginCheckError =
  | MissingCredentialError
  | RateLimitedError
  | UnauthorizedError
  | UnexpectedStatusError
  | InvalidResponseError
  | UpstreamTransportError

export interface PluginWireError {
  readonly _tag: PluginCheckError["_tag"]
  readonly message: string
  readonly status?: number
  readonly credential?: string
}

export const toPluginWireError = (error: PluginCheckError): PluginWireError => {
  switch (error._tag) {
    case "MissingCredentialError":
      return {
        _tag: error._tag,
        message: error.message,
        credential: error.credential,
      }
    case "RateLimitedError":
    case "UnauthorizedError":
    case "UnexpectedStatusError":
      return {
        _tag: error._tag,
        message: error.message,
        status: error.status,
      }
    case "InvalidResponseError":
    case "UpstreamTransportError":
      return {
        _tag: error._tag,
        message: error.message,
      }
  }
}

export const toTransportError =
  (pluginId: string, message: string, url?: string) =>
  (cause: HttpClientError.HttpClientError): UpstreamTransportError =>
    new UpstreamTransportError({
      pluginId,
      message,
      url,
      cause,
    })
