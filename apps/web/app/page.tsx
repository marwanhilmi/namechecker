"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { parseAsArrayOf, parseAsString, useQueryStates } from "nuqs"
import { Check, Link2 } from "lucide-react"
import { SearchInput } from "@/components/search-input"
import { PluginToggles } from "@/components/plugin-toggles"
import { ResultsGrid } from "@/components/results-grid"
import { ProgressBar } from "@/components/progress-bar"
import { HistoryPanel } from "@/components/history-panel"
import { useStreamingCheck } from "@/lib/use-streaming-check"
import { useCheckHistory } from "@/lib/use-check-history"

interface PluginMeta {
  id: string
  name: string
  icon: string
  hidden?: boolean
}

const PLUGINS: PluginMeta[] = [
  { id: "domain", name: "Domain", icon: "globe", hidden: true },
  { id: "vercel-domain", name: "Domain (Vercel)", icon: "vercel" },
  { id: "github", name: "GitHub", icon: "github" },
  { id: "npm", name: "npm", icon: "package" },
  { id: "crates", name: "crates.io", icon: "package" },
  { id: "jsr", name: "JSR", icon: "package" },
  { id: "rubygems", name: "RubyGems", icon: "package" },
  { id: "pypi", name: "PyPI", icon: "package" },
  { id: "twitter", name: "Twitter / X", icon: "twitter", hidden: true },
  { id: "twitter-scrape", name: "Twitter / X (no API)", icon: "twitter" },
  { id: "bluesky", name: "Bluesky", icon: "bluesky" },
]

const PLUGINS_KEY = "namechecker:enabled-plugins"

const VISIBLE_PLUGINS = PLUGINS.filter((p) => !p.hidden)

function loadEnabled(): Set<string> {
  if (typeof window === "undefined") return new Set(VISIBLE_PLUGINS.map((p) => p.id))
  try {
    const stored = localStorage.getItem(PLUGINS_KEY)
    if (stored) {
      const ids = JSON.parse(stored) as string[]
      return new Set(ids.filter((id) => VISIBLE_PLUGINS.some((p) => p.id === id)))
    }
  } catch {}
  return new Set(VISIBLE_PLUGINS.map((p) => p.id))
}

export default function Home() {
  const [{ q, plugins: urlPlugins }, setParams] = useQueryStates({
    q: parseAsString.withDefault(""),
    plugins: parseAsArrayOf(parseAsString, ",").withDefault([]),
  })

  const [enabled, setEnabled] = useState<Set<string>>(() => loadEnabled())
  const [validationError, setValidationError] = useState<string | null>(null)
  const { results, pending, total, completed, isLoading, error, check } = useStreamingCheck()
  const history = useCheckHistory()
  const wasLoadingRef = useRef(false)
  const hasAutoSearched = useRef(false)

  useEffect(() => {
    localStorage.setItem(PLUGINS_KEY, JSON.stringify([...enabled]))
  }, [enabled])

  useEffect(() => {
    if (hasAutoSearched.current || !q) return
    hasAutoSearched.current = true

    const validUrlPlugins = urlPlugins.filter((id) => VISIBLE_PLUGINS.some((p) => p.id === id))
    const pluginIds = validUrlPlugins.length > 0 ? validUrlPlugins : [...loadEnabled()]

    if (validUrlPlugins.length > 0) {
      setEnabled(new Set(validUrlPlugins))
    }

    if (pluginIds.length > 0) {
      void setParams({ q, plugins: pluginIds })
      check(q, pluginIds)
    }
  }, [q, urlPlugins, check, setParams])

  useEffect(() => {
    if (wasLoadingRef.current && !isLoading && Object.keys(results).length > 0) {
      history.add({
        name: q,
        results,
        enabledPlugins: [...enabled],
      })
    }
    wasLoadingRef.current = isLoading
  }, [isLoading])

  const handleToggle = useCallback((id: string) => {
    setEnabled((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  const handleEnableAll = useCallback(() => {
    setEnabled(new Set(VISIBLE_PLUGINS.map((p) => p.id)))
  }, [])

  const handleDisableAll = useCallback(() => {
    setEnabled(new Set())
  }, [])

  const handleSearch = useCallback(
    (name: string) => {
      if (enabled.size === 0) {
        setValidationError("Enable at least one service to check.")
        return
      }
      setValidationError(null)
      void setParams({ q: name, plugins: [...enabled] })
      check(name, [...enabled])
    },
    [enabled, check, setParams],
  )

  const handleRerun = useCallback(
    (name: string, enabledPlugins: string[]) => {
      setEnabled(new Set(enabledPlugins))
      setValidationError(null)
      void setParams({ q: name, plugins: enabledPlugins })
      check(name, enabledPlugins)
    },
    [check, setParams],
  )

  const [copied, setCopied] = useState(false)
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null)

  const handleCopyLink = useCallback(() => {
    void navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current)
    copyTimeoutRef.current = setTimeout(() => setCopied(false), 2000)
  }, [])

  const displayError = validationError ?? error
  const hasResults = Object.keys(results).length > 0

  return (
    <div className="flex min-h-screen flex-col items-center bg-background px-4 py-12 font-sans sm:px-6 sm:py-20">
      <div className="flex w-full max-w-2xl flex-col items-center gap-8">
        <header className="text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            namechecker
          </h1>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            Check if your project name is available across the web.
          </p>
        </header>

        <div className="w-full space-y-6">
          <SearchInput onSearch={handleSearch} isLoading={isLoading} defaultValue={q} />

          <PluginToggles
            plugins={VISIBLE_PLUGINS}
            enabled={enabled}
            onToggle={handleToggle}
            onEnableAll={handleEnableAll}
            onDisableAll={handleDisableAll}
          />
        </div>

        {displayError && (
          <div className="w-full rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm leading-relaxed text-destructive">
            {displayError}
          </div>
        )}

        {q && (hasResults || isLoading) && (
          <div className="w-full space-y-4">
            <div className="flex flex-col items-center gap-2">
              <h2 className="text-lg font-medium text-foreground">
                Results for <span className="font-mono font-semibold">{q}</span>
              </h2>
              {hasResults && !isLoading && (
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      Share results
                    </>
                  )}
                </button>
              )}
            </div>
            {total > 0 && <ProgressBar completed={completed} total={total} isLoading={isLoading} />}
          </div>
        )}

        <ResultsGrid
          plugins={VISIBLE_PLUGINS}
          results={results}
          pending={pending}
          enabled={enabled}
        />

        <HistoryPanel
          entries={history.entries}
          onRerun={handleRerun}
          onRemove={history.remove}
          onClear={history.clear}
        />
      </div>
    </div>
  )
}
