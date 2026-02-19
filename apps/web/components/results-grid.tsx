"use client"

import { ResultCard } from "./result-card"

interface CheckResult {
  available: boolean | null
  url?: string
  message?: string
  subs?: readonly { label: string; available: boolean | null; url: string }[]
}

interface PluginMeta {
  id: string
  name: string
  icon: string
  hidden?: boolean
}

interface ResultsGridProps {
  plugins: PluginMeta[]
  results: Record<string, CheckResult>
  pending: Set<string>
  enabled: Set<string>
}

export function ResultsGrid({ plugins, results, pending, enabled }: ResultsGridProps) {
  const activePlugins = plugins.filter((p) => enabled.has(p.id))
  const hasAny = Object.keys(results).length > 0 || pending.size > 0

  if (!hasAny) return null

  return (
    <div className="grid w-full gap-2.5">
      {activePlugins.map((plugin) => (
        <ResultCard
          key={plugin.id}
          pluginId={plugin.id}
          pluginName={plugin.name}
          pluginIcon={plugin.icon}
          result={results[plugin.id] ?? null}
          isPending={pending.has(plugin.id)}
        />
      ))}
    </div>
  )
}
