"use client"

import { useRef, type FormEvent } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Loader2, Search } from "lucide-react"

interface SearchInputProps {
  onSearch: (name: string) => void
  isLoading: boolean
  defaultValue?: string
}

export function SearchInput({ onSearch, isLoading, defaultValue }: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const value = inputRef.current?.value.trim()
    if (value) onSearch(value)
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full gap-3">
      <Input
        ref={inputRef}
        type="text"
        placeholder="Enter a project name..."
        pattern="[a-zA-Z0-9-]+"
        title="Letters, numbers, and hyphens only"
        maxLength={64}
        required
        autoFocus
        defaultValue={defaultValue}
        className="h-11 flex-1 rounded-lg px-3.5 text-sm"
      />
      <Button
        type="submit"
        disabled={isLoading}
        size="lg"
        className="h-11 gap-2 rounded-lg px-5 text-sm font-medium"
      >
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        {isLoading ? "Checking" : "Check"}
      </Button>
    </form>
  )
}
