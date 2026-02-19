"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ICONS } from "./icons"
import { ChevronDown, ChevronRight, ExternalLink, Loader2 } from "lucide-react"

interface SubResult {
  label: string
  available: boolean | null
  url: string
}

interface CheckResult {
  available: boolean | null
  url?: string
  message?: string
  subs?: readonly SubResult[]
}

interface ResultCardProps {
  pluginId: string
  pluginName: string
  pluginIcon: string
  result: CheckResult | null
  isPending: boolean
}

export function ResultCard({ pluginName, pluginIcon, result, isPending }: ResultCardProps) {
  const [expanded, setExpanded] = useState(false)

  // Auto-expand cards with partial availability when result arrives
  const isPartialResult =
    result &&
    result.available === false &&
    result.subs &&
    result.subs.length > 0 &&
    result.subs.some((s) => s.available === true)

  useEffect(() => {
    if (isPartialResult) {
      setExpanded(true)
    }
  }, [isPartialResult])
  const Icon = ICONS[pluginIcon]

  if (isPending) {
    return (
      <Card size="sm">
        <CardContent className="flex items-center gap-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
            {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium">{pluginName}</div>
            <div className="mt-1 h-3.5 w-24 animate-pulse rounded-md bg-muted" />
          </div>
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (!result) return null

  // Detect partial availability: top-level is taken but some subs are available
  const hasPartial =
    result.available === false &&
    result.subs &&
    result.subs.length > 0 &&
    result.subs.some((s) => s.available === true)

  const variant = hasPartial
    ? ("warning" as const)
    : result.available === true
      ? ("success" as const)
      : result.available === false
        ? ("destructive" as const)
        : ("secondary" as const)

  const statusLabel = hasPartial
    ? "Partial"
    : result.available === true
      ? "Available"
      : result.available === false
        ? "Taken"
        : "Unknown"

  const iconColor = hasPartial
    ? "text-warning"
    : result.available === true
      ? "text-success"
      : result.available === false
        ? "text-destructive"
        : "text-muted-foreground"

  const iconBg = hasPartial
    ? "bg-warning/15"
    : result.available === true
      ? "bg-success/10"
      : result.available === false
        ? "bg-destructive/10"
        : "bg-muted"

  const hasSubs = result.subs && result.subs.length > 0
  const toggle = () => setExpanded(!expanded)

  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-0">
        <div className="flex items-center gap-3.5">
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
            {Icon && <Icon className={`h-4 w-4 ${iconColor}`} />}
          </div>
          <button
            className="flex flex-1 min-w-0 items-center gap-2 text-left"
            onClick={hasSubs ? toggle : undefined}
            disabled={!hasSubs}
          >
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium leading-snug">{pluginName}</div>
              {result.message ? (
                <div className="mt-0.5 truncate text-[13px] leading-relaxed text-muted-foreground">
                  {result.message}
                </div>
              ) : result.url ? (
                <div className="mt-0.5 truncate text-[13px] leading-relaxed text-muted-foreground">
                  {result.url}
                </div>
              ) : null}
            </div>
            {hasSubs &&
              (expanded ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              ))}
          </button>
          <Badge variant={variant}>{statusLabel}</Badge>
        </div>

        {hasSubs && expanded && (
          <div className="mt-3 grid gap-1.5 border-t border-border pt-3">
            {result.subs!.map((sub) => (
              <div
                key={sub.label}
                className="flex items-center gap-2.5 text-[13px] leading-relaxed"
              >
                <span
                  className={`w-3.5 text-center font-medium ${
                    sub.available === true
                      ? "text-success"
                      : sub.available === false
                        ? "text-destructive"
                        : "text-muted-foreground"
                  }`}
                >
                  {sub.available === true ? "✓" : sub.available === false ? "✗" : "?"}
                </span>
                <span className="font-mono flex-1 text-[13px]">{sub.label}</span>
                <a
                  href={sub.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <Badge
                  variant={
                    sub.available === true
                      ? "success"
                      : sub.available === false
                        ? "destructive"
                        : "secondary"
                  }
                  className="text-[11px] px-2 h-5"
                >
                  {sub.available === true
                    ? "available"
                    : sub.available === false
                      ? "taken"
                      : "unknown"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
