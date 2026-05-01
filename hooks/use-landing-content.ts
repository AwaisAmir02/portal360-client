"use client"

import { useEffect, useState } from "react"
import { defaultContent, getLandingContent, LandingContent } from "@/lib/landing-content"

export function useLandingContent(): LandingContent {
  const [content, setContent] = useState<LandingContent>(defaultContent)

  useEffect(() => {
    setContent(getLandingContent())

    const sync = () => setContent(getLandingContent())
    window.addEventListener("storage", sync)
    window.addEventListener("portal360_cms_updated", sync)
    return () => {
      window.removeEventListener("storage", sync)
      window.removeEventListener("portal360_cms_updated", sync)
    }
  }, [])

  return content
}
