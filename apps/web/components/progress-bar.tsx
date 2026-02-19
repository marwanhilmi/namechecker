"use client"

interface ProgressBarProps {
  completed: number
  total: number
  isLoading: boolean
}

export function ProgressBar({ completed, total, isLoading }: ProgressBarProps) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0

  return (
    <div className="flex w-full items-center gap-3">
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
        {isLoading && pct < 100 && (
          <div className="absolute inset-0 animate-pulse rounded-full bg-muted-foreground/10" />
        )}
      </div>
      <span className="min-w-12 text-right text-[13px] tabular-nums text-muted-foreground">
        {completed}/{total}
      </span>
    </div>
  )
}
