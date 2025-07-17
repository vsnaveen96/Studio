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
    <div>
       <h3 className="text-sm font-medium text-muted-foreground mb-2">Theme</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {themes.map((t) => (
          <Button
            key={t.value}
            variant="outline"
            className={cn(
              "w-full justify-center",
              theme === t.value && "border-2 border-primary"
            )}
            onClick={() => setTheme(t.value)}
          >
            {theme === t.value && <Check className="mr-2 h-4 w-4" />}
            {t.name}
          </Button>
        ))}
      </div>
    </div>
  )
}
