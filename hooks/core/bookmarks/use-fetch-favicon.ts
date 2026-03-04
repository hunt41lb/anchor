// @/hooks/core/bookmarks/use-fetch-favicon.ts

"use client"

import { useState, useCallback } from "react"
import { logger } from "@/utils/logging/logger"

export interface FaviconResponse {
  success: boolean
  faviconUrl: string | null
  source: "google" | "duckduckgo" | null
  domain: string
  message?: string
}

export interface UseFetchFaviconOptions {
  workspaceSlug: string
  onSuccess?: (faviconUrl: string) => void
  onError?: (error: Error) => void
}

export function useFetchFavicon({
  workspaceSlug,
  onSuccess,
  onError
}: UseFetchFaviconOptions) {
  const [isLoading, setIsLoading] = useState(false)
  const [faviconUrl, setFaviconUrl] = useState<string | null>(null)
  const [error, setError] = useState<Error | null>(null)

  const fetchFavicon = useCallback(async (url: string) => {
    // Reset state
    setIsLoading(true)
    setError(null)
    setFaviconUrl(null)

    try {
      // Validate URL format
      if (!url) {
        throw new Error("URL is required")
      }

      // Ensure URL has protocol
      const urlWithProtocol = url.startsWith("http") ? url : `https://${url}`

      logger.info("Fetching favicon", { url: urlWithProtocol, workspaceSlug })

      const response = await fetch(
        `/api/core/workspaces/${workspaceSlug}/bookmarks/favicon?url=${encodeURIComponent(urlWithProtocol)}`
      )

      if (!response.ok) {
        throw new Error(`Failed to fetch favicon: ${response.statusText}`)
      }

      const data: FaviconResponse = await response.json()

      if (data.success && data.faviconUrl) {
        setFaviconUrl(data.faviconUrl)
        onSuccess?.(data.faviconUrl)

        logger.success("Favicon fetched successfully", {
          url: urlWithProtocol,
          source: data.source,
          faviconUrl: data.faviconUrl
        })
      } else {
        // No favicon found, but not an error
        logger.info("No favicon found", { url: urlWithProtocol, message: data.message })
        setFaviconUrl(null)
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error("Unknown error occurred")
      setError(error)
      onError?.(error)

      logger.error("Failed to fetch favicon", {
        url,
        error: error.message
      })
    } finally {
      setIsLoading(false)
    }
  }, [workspaceSlug, onSuccess, onError])

  const reset = useCallback(() => {
    setIsLoading(false)
    setFaviconUrl(null)
    setError(null)
  }, [])

  return {
    fetchFavicon,
    faviconUrl,
    isLoading,
    error,
    reset
  }
}
