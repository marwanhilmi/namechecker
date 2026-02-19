"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { HistoryEntry } from "@/lib/use-check-history"
import { ChevronDown, ChevronRight, History, RotateCcw, Trash2, X } from "lucide-react"

function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return "just now"
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

interface HistoryPanelProps {
  entries: HistoryEntry[]
  onRerun: (name: string, enabledPlugins: string[]) => void
  onRemove: (id: string) => void
  onClear: () => void
}

export function HistoryPanel({ entries, onRerun, onRemove, onClear }: HistoryPanelProps) {
  const [open, setOpen] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  if (entries.length === 0) return null

  return (
    <div className="w-full">
      <button
        className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        onClick={() => setOpen(!open)}
      >
        <span className="flex items-center gap-2.5">
          <History className="h-4 w-4" />
          <span className="font-medium">History</span>
          <span className="text-xs tabular-nums">({entries.length})</span>
        </span>
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>

      {open && (
        <div className="mt-2.5 grid gap-2.5">
          {entries.map((entry) => {
            const avail = Object.values(entry.results).filter((r) => r.available === true).length
            const partial = Object.values(entry.results).filter(
              (r) =>
                r.available === false &&
                r.subs &&
                r.subs.length > 0 &&
                r.subs.some((s) => s.available === true),
            ).length
            const taken =
              Object.values(entry.results).filter((r) => r.available === false).length - partial
            const unknown = Object.values(entry.results).length - avail - partial - taken
            const isExpanded = expandedId === entry.id

            return (
              <Card key={entry.id} size="sm">
                <CardHeader className="pb-0">
                  <div className="flex items-center gap-2.5">
                    <button
                      className="flex flex-1 items-center gap-2 text-left"
                      onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      )}
                      <CardTitle className="truncate font-mono text-sm">{entry.name}</CardTitle>
                    </button>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {relativeTime(entry.timestamp)}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                      onClick={() => onRerun(entry.name, entry.enabledPlugins)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => onRemove(entry.id)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-2">
                    {avail > 0 && <Badge variant="success">{avail} available</Badge>}
                    {partial > 0 && <Badge variant="warning">{partial} partial</Badge>}
                    {taken > 0 && <Badge variant="destructive">{taken} taken</Badge>}
                    {unknown > 0 && <Badge variant="secondary">{unknown} unknown</Badge>}
                  </div>
                  {isExpanded && (
                    <div className="mt-3 grid gap-1.5 border-t pt-3">
                      {Object.entries(entry.results).map(([pluginId, result]) => {
                        const isPartial =
                          result.available === false &&
                          result.subs &&
                          result.subs.length > 0 &&
                          result.subs.some((s) => s.available === true)
                        return (
                          <div
                            key={pluginId}
                            className="flex items-center justify-between text-[13px] leading-relaxed"
                          >
                            <span className="text-muted-foreground">{pluginId}</span>
                            <span
                              className={
                                result.available === true
                                  ? "text-success font-medium"
                                  : isPartial
                                    ? "text-warning font-medium"
                                    : result.available === false
                                      ? "text-destructive font-medium"
                                      : "text-muted-foreground"
                              }
                            >
                              {result.available === true
                                ? "available"
                                : isPartial
                                  ? "partial"
                                  : result.available === false
                                    ? "taken"
                                    : "unknown"}
                              {result.message ? ` — ${result.message}` : ""}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 text-sm text-muted-foreground hover:text-destructive"
            onClick={onClear}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear history
          </Button>
        </div>
      )}
    </div>
  )
}
