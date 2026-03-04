// @/app/api/core/workspaces/[workspaceSlug]/bookmarks/favicon/route.ts

import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const url = searchParams.get("url")

    if (!url) {
      return NextResponse.json(
        { error: "URL parameter is required" },
        { status: 400 }
      )
    }

    // Extract domain from URL
    let domain: string
    try {
      const urlObj = new URL(url.startsWith("http") ? url : `https://${url}`)
      domain = urlObj.hostname
    } catch {
      return NextResponse.json(
        { error: "Invalid URL format" },
        { status: 400 }
      )
    }

    // Try Google's favicon service first
    const googleFaviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=128`

    try {
      const googleResponse = await fetch(googleFaviconUrl, {
        next: { revalidate: 86400 } // Cache for 24 hours
      })

      if (googleResponse.ok) {
        const contentType = googleResponse.headers.get("content-type")

        // Check if we got a valid image response
        if (contentType && contentType.startsWith("image/")) {
          return NextResponse.json({
            success: true,
            faviconUrl: googleFaviconUrl,
            source: "google",
            domain
          })
        }
      }
    } catch (googleError) {
      console.error("Google favicon fetch failed:", googleError)
    }

    // Fallback to DuckDuckGo
    const duckDuckGoUrl = `https://icons.duckduckgo.com/ip3/${domain}.ico`

    try {
      const duckResponse = await fetch(duckDuckGoUrl, {
        next: { revalidate: 86400 } // Cache for 24 hours
      })

      if (duckResponse.ok) {
        const contentType = duckResponse.headers.get("content-type")

        if (contentType && contentType.startsWith("image/")) {
          return NextResponse.json({
            success: true,
            faviconUrl: duckDuckGoUrl,
            source: "duckduckgo",
            domain
          })
        }
      }
    } catch (duckError) {
      console.error("DuckDuckGo favicon fetch failed:", duckError)
    }

    // If both fail, return a default response
    return NextResponse.json({
      success: false,
      faviconUrl: null,
      source: null,
      domain,
      message: "Could not fetch favicon from any source"
    })

  } catch (error) {
    console.error("Favicon fetch error:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

// Support prefetch
export async function HEAD() {
  return new NextResponse(null, { status: 200 })
}
