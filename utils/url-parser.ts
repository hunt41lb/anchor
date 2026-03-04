// @/utils/url-parser.ts

/**
 * Utility functions for parsing URLs and extracting domain information
 */

/**
 * Parse a URL and extract domain information
 * @param url - The URL to parse
 * @returns Object containing domain, subdomain, and fullDomain
 *
 * @example
 * parseUrl("https://support.apple.com/guide")
 * // Returns: { domain: "apple.com", subdomain: "support", fullDomain: "support.apple.com" }
 *
 * @example
 * parseUrl("https://www.google.com")
 * // Returns: { domain: "google.com", subdomain: "www", fullDomain: "www.google.com" }
 *
 * @example
 * parseUrl("https://github.com")
 * // Returns: { domain: "github.com", subdomain: null, fullDomain: "github.com" }
 */
export function parseUrl(url: string): {
  domain: string
  subdomain: string | null
  fullDomain: string
} {
  try {
    // Ensure the URL has a protocol
    let urlToParse = url
    if (!url.match(/^https?:\/\//)) {
      urlToParse = `https://${url}`
    }

    const urlObj = new URL(urlToParse)
    const hostname = urlObj.hostname.toLowerCase()

    // Remove www. prefix if present (www is too common to be meaningful)
    const hostnameWithoutWww = hostname.replace(/^www\./, '')

    // Split the hostname into parts
    const parts = hostnameWithoutWww.split('.')

    // Handle different cases
    if (parts.length === 1) {
      // Local domain (e.g., "localhost")
      return {
        domain: parts[0],
        subdomain: null,
        fullDomain: parts[0]
      }
    } else if (parts.length === 2) {
      // Simple domain (e.g., "apple.com")
      return {
        domain: hostnameWithoutWww,
        subdomain: null,
        fullDomain: hostnameWithoutWww
      }
    } else {
      // Has subdomain(s)
      // Handle special cases like co.uk, com.au, etc.
      const tldPatterns = [
        /\.co\.[a-z]{2}$/,    // .co.uk, .co.jp, etc.
        /\.com\.[a-z]{2}$/,   // .com.au, .com.br, etc.
        /\.net\.[a-z]{2}$/,   // .net.au, etc.
        /\.org\.[a-z]{2}$/,   // .org.uk, etc.
        /\.gov\.[a-z]{2}$/,   // .gov.uk, etc.
        /\.ac\.[a-z]{2}$/,    // .ac.uk, etc.
        /\.edu\.[a-z]{2}$/,   // .edu.au, etc.
      ]

      let domainParts = 2 // Default: last 2 parts are the domain

      // Check if it matches any special TLD pattern
      for (const pattern of tldPatterns) {
        if (pattern.test(hostnameWithoutWww)) {
          domainParts = 3 // Last 3 parts are the domain for these TLDs
          break
        }
      }

      const domain = parts.slice(-domainParts).join('.')
      const subdomainParts = parts.slice(0, -domainParts)
      const subdomain = subdomainParts.length > 0 ? subdomainParts.join('.') : null

      return {
        domain,
        subdomain,
        fullDomain: hostnameWithoutWww
      }
    }
  } catch (error) {
    // If URL parsing fails, return the input as domain
    console.error('Failed to parse URL:', url, error)
    return {
      domain: url,
      subdomain: null,
      fullDomain: url
    }
  }
}

/**
 * Check if a URL is a local/internal address
 * @param url - The URL to check
 * @returns true if the URL is local/internal
 */
export function isLocalUrl(url: string): boolean {
  try {
    const urlObj = new URL(url.startsWith('http') ? url : `https://${url}`)
    const hostname = urlObj.hostname

    // Check for localhost
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return true
    }

    // Check for local IPv4 addresses
    const ipv4Pattern = /^(\d{1,3}\.){3}\d{1,3}$/
    if (ipv4Pattern.test(hostname)) {
      const parts = hostname.split('.').map(Number)
      // Check for private IP ranges
      if (
        parts[0] === 10 || // 10.0.0.0/8
        (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) || // 172.16.0.0/12
        (parts[0] === 192 && parts[1] === 168) // 192.168.0.0/16
      ) {
        return true
      }
    }

    // Check for local IPv6
    if (hostname === '::1' || hostname.startsWith('fe80:')) {
      return true
    }

    // Check for .local domains
    if (hostname.endsWith('.local')) {
      return true
    }

    return false
  } catch {
    return false
  }
}

/**
 * Extract the protocol from a URL
 * @param url - The URL to parse
 * @returns The protocol (http, https, etc.) or null
 */
export function getProtocol(url: string): string | null {
  try {
    const urlObj = new URL(url)
    return urlObj.protocol.replace(':', '')
  } catch {
    return null
  }
}

/**
 * Get the IP address from a URL if it's an IP-based URL
 * @param url - The URL to check
 * @returns The IP address or null
 */
export function getIpAddress(url: string): string | null {
  try {
    const urlObj = new URL(url.startsWith('http') ? url : `https://${url}`)
    const hostname = urlObj.hostname

    // Check for IPv4
    const ipv4Pattern = /^(\d{1,3}\.){3}\d{1,3}$/
    if (ipv4Pattern.test(hostname)) {
      return hostname
    }

    // Check for IPv6 (basic check)
    if (hostname.includes(':')) {
      return hostname
    }

    return null
  } catch {
    return null
  }
}
