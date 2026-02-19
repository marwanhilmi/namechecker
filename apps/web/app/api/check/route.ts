import { Effect, Stream } from "effect"
import { FetchHttpClient } from "effect/unstable/http"
import { checkAllStream, pluginMeta } from "@namechecker/core/registry"

const NAME_PATTERN = /^[a-zA-Z0-9-]+$/

export async function POST(request: Request) {
  const body = await request.json()
  const { name, plugins } = body as { name: string; plugins: string[] }

  if (!name || typeof name !== "string" || !NAME_PATTERN.test(name)) {
    return Response.json(
      { error: "Invalid name. Use only letters, numbers, and hyphens." },
      { status: 400 },
    )
  }

  if (name.length > 64) {
    return Response.json({ error: "Name must be 64 characters or fewer." }, { status: 400 })
  }

  const validIds = pluginMeta.map((p) => p.id)
  const enabledIds = Array.isArray(plugins)
    ? plugins.filter((id: string) => validIds.includes(id))
    : validIds

  const ndjsonStream = checkAllStream(name, enabledIds).pipe(
    Stream.map((item) => JSON.stringify(item) + "\n"),
    Stream.provide(FetchHttpClient.layer),
  )

  const encoder = new TextEncoder()
  const readable = new ReadableStream({
    async start(controller) {
      try {
        await Effect.runPromise(
          Stream.runForEach(ndjsonStream, (line) =>
            Effect.sync(() => controller.enqueue(encoder.encode(line))),
          ),
        )
      } catch {
        // stream errored, close gracefully
      } finally {
        controller.close()
      }
    },
  })

  return new Response(readable, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Transfer-Encoding": "chunked",
      "Cache-Control": "no-cache",
    },
  })
}

export async function GET() {
  return Response.json({ plugins: pluginMeta })
}
