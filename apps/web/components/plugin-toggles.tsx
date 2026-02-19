"use client"

import { Button } from "@/components/ui/button"
import { ICONS } from "./icons"
import { Check } from "lucide-react"

interface PluginMeta {
  id: string
  name: string
  icon: string
  hidden?: boolean
}

interface PluginTogglesProps {
  plugins: PluginMeta[]
  enabled: Set<string>
  onToggle: (id: string) => void
  onEnableAll: () => void
  onDisableAll: () => void
}

export function PluginToggles({
  plugins,
  enabled,
  onToggle,
  onEnableAll,
  onDisableAll,
}: PluginTogglesProps) {
  const allOn = plugins.every((p) => enabled.has(p.id))
  const noneOn = plugins.every((p) => !enabled.has(p.id))

  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Services
        </span>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="xs"
            className="text-xs text-muted-foreground"
            onClick={onEnableAll}
            disabled={allOn}
          >
            All
          </Button>
          <Button
            variant="ghost"
            size="xs"
            className="text-xs text-muted-foreground"
            onClick={onDisableAll}
            disabled={noneOn}
          >
            None
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {plugins.map((plugin) => {
          const isOn = enabled.has(plugin.id)
          const Icon = ICONS[plugin.icon]
          return (
            <button
              key={plugin.id}
              type="button"
              onClick={() => onToggle(plugin.id)}
              className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] leading-relaxed transition-colors ${
                isOn
                  ? "bg-primary/10 text-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <div
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                  isOn
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-transparent"
                }`}
              >
                {isOn && <Check className="h-3 w-3" />}
              </div>
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate">{plugin.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
