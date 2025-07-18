"use client"

import * as React from "react"
import { Check, Text } from "lucide-react"
import { useFont } from "@/components/font-provider"
import type { Font } from "@/components/font-provider"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

export function FontSwitcher() {
  const { font, setFont } = useFont()

  const fonts: { name: string; value: Font; family: string }[] = [
    { name: "PT Sans", value: "pt-sans", family: "'PT Sans', sans-serif" },
    { name: "Open Sans", value: "open-sans", family: "'Open Sans', sans-serif" },
    { name: "Roboto", value: "roboto", family: "'Roboto', sans-serif" },
    { name: "Lato", value: "lato", family: "'Lato', sans-serif" },
  ]
  
  const selectedFont = fonts.find(f => f.value === font)

  return (
    <div className="flex items-center justify-between p-4 border rounded-lg">
      <h3 className="text-lg font-medium">Font</h3>
      
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
             <Text className="h-5 w-5 mr-2" />
             <span>{selectedFont?.name}</span>
            <span className="sr-only">Toggle font</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {fonts.map((f) => (
            <DropdownMenuItem key={f.value} onClick={() => setFont(f.value)}>
              <span style={{fontFamily: f.family}}>{f.name}</span>
              {font === f.value && <Check className="ml-auto h-4 w-4" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
