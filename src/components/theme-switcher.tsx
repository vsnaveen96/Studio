"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Check } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()

  const themes = [
    { name: "Light", value: "light" },
    { name: "Dark", value: "dark" },
    { name: "System", value: "system" },
  ]

  return (
    <div className="space-y-2">
      {themes.map((t) => (
        <Button
          key={t.value}
          variant="outline"
          className={cn(
            "w-full justify-start",
            theme === t.value && "border-primary"
          )}
          onClick={() => setTheme(t.value)}
        >
          {theme === t.value && <Check className="mr-2 h-4 w-4" />}
          {t.name}
        </Button>
      ))}
    </div>
  )
}
