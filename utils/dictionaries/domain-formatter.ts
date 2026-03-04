// @/utils/dictionaries/domain-formatter.ts

/**
 * Domain formatting utilities for consistent naming across the application
 * Used for auto-tagging, bookmark titles, and anywhere domain names need formatting
 */

import { getBrandColor, getBrandColorFromUrl } from "./brand-colors";

// =====================================
// Domain Special Cases Dictionary
// =====================================

export const DOMAIN_SPECIAL_CASES: Record<string, string> = {
  // Tech companies
  'github': 'GitHub',
  'gitlab': 'GitLab',
  'bitbucket': 'BitBucket',
  'stackoverflow': 'Stack Overflow',
  'youtube': 'YouTube',
  'paypal': 'PayPal',
  'ebay': 'eBay',
  'fedex': 'FedEx',
  'ups': 'UPS',
  'proxmox': 'Proxmox',

  // Cloud providers
  'aws': 'AWS',
  'gcp': 'GCP',
  'digitalocean': 'DigitalOcean',
  'linode': 'Linode',
  'vultr': 'Vultr',
  'netlify': 'Netlify',
  'vercel': 'Vercel',
  'cloudflare': 'Cloudflare',

  // Security
  'paloaltonetworks': 'Palo Alto Networks',
  'crowdstrike': 'CrowdStrike',
  'checkpoint': 'Check Point',
  'fortinet': 'Fortinet',
  'okta': 'Okta',
  'zscaler': 'Zscaler',
  'cyberark': 'CyberArk',
  'bitdefender': 'Bitdefender',
  'mcafee': 'McAfee',
  'norton': 'Norton',
  'trendmicro': 'Trend Micro',
  'darktrace': 'Darktrace',
  'knowbe4': 'KnowBe4',
  'cylance': 'Cylance',
  'sentinelone': 'SentinelOne',
  'tenable': 'Tenable',
  'qualys': 'Qualys',
  'sophos': 'Sophos',
  'rapid7': 'Rapid7',
  'barracuda': 'Barracuda',
  'onetrust': 'OneTrust',
  'letsencrypt': "Let's Encrypt",
  'sucuri': 'Sucuri',
  'shodan': 'Shodan',
  'proofpoint': 'Proofpoint',
  'ivanti': 'Ivanti',
  'tanium': 'Tanium',
  'wazuh': 'Wazuh',
  'ossec': 'OSSEC',
  'pfsense': 'pfSense',
  'opnsense': 'OPNsense',
  'securityonion': 'Security Onion',
  'zeek': 'Zeek',
  'snort': 'Snort',

  // Developer tools
  'npm': 'NPM',
  'npmjs': 'NPM',
  'pypi': 'PyPI',
  'rubygems': 'RubyGems',
  'packagist': 'Packagist',
  'nuget': 'NuGet',
  'homebrew': 'Homebrew',
  'dockerhub': 'Docker Hub',
  'quay': 'Quay',

  // Databases
  'mongodb': 'MongoDB',
  'postgresql': 'PostgreSQL',
  'mysql': 'MySQL',
  'mariadb': 'MariaDB',
  'redis': 'Redis',
  'elasticsearch': 'Elasticsearch',
  'neo4j': 'Neo4j',
  'couchdb': 'CouchDB',
  'cassandra': 'Cassandra',

  // Microsoft
  'microsoft': 'Microsoft',
  'microsoftonline': 'Microsoft Online',
  'visualstudio': 'Visual Studio',
  'azure': 'Azure',
  'outlook': 'Outlook',
  'office365': 'Office 365',

  // Google
  'google': 'Google',
  'gmail': 'Gmail',
  'googleapis': 'Google APIs',
  'googleusercontent': 'Google User Content',
  'googlesource': 'Google Source',
  'android': 'Android',
  'firebase': 'Firebase',

  // Social media
  'facebook': 'Facebook',
  'instagram': 'Instagram',
  'twitter': 'Twitter',
  'x': 'X',
  'reddit': 'Reddit',
  'discord': 'Discord',
  'slack': 'Slack',
  'telegram': 'Telegram',
  'whatsapp': 'WhatsApp',
  'tiktok': 'TikTok',
  'snapchat': 'Snapchat',
  'linkedin': 'LinkedIn',
  'pinterest': 'Pinterest',
  'tumblr': 'Tumblr',
  'flickr': 'Flickr',
  'medium': 'Medium',
  'substack': 'Substack',

  // Enterprise
  'salesforce': 'Salesforce',
  'hubspot': 'HubSpot',
  'zendesk': 'Zendesk',
  'atlassian': 'Atlassian',
  'jira': 'Jira',
  'confluence': 'Confluence',
  'trello': 'Trello',
  'asana': 'Asana',
  'monday': 'Monday',
  'notion': 'Notion',
  'airtable': 'Airtable',
  'broadcom': 'Broadcom',
  'workday': 'Workday',

  // E-commerce
  'amazon': 'Amazon',
  'shopify': 'Shopify',
  'woocommerce': 'WooCommerce',
  'stripe': 'Stripe',
  'square': 'Square',
  'paystack': 'Paystack',
  'bestbuy': 'Best Buy',

  // Documentation
  'readthedocs': 'Read the Docs',
  'gitbook': 'GitBook',
  'docusaurus': 'Docusaurus',
  'mkdocs': 'MkDocs',

  // Other
  'serverfault': 'Server Fault',
  'superuser': 'Super User',
  'askubuntu': 'Ask Ubuntu',
  'mathoverflow': 'Math Overflow',
  'tex': 'TeX',
  'imdb': 'IMDB',
  'ietf': 'IETF',
  'w3': 'W3C',
  'mdn': 'MDN',
  'whatwg': 'WHATWG',

  // AI/ML
  'openai': 'OpenAI',
  'chatgpt': 'ChatGPT',
  'anthropic': 'Anthropic',
  'huggingface': 'Hugging Face',
  'kaggle': 'Kaggle',
  'colab': 'Colab',
  'jupyter': 'Jupyter',
  'tensorflow': 'TensorFlow',
  'pytorch': 'PyTorch',

  // Design
  'figma': 'Figma',
  'dribbble': 'Dribbble',
  'behance': 'Behance',
  'invision': 'InVision',
  'sketch': 'Sketch',
  'adobe': 'Adobe',
  'canva': 'Canva',
  'unsplash': 'Unsplash',
  'pexels': 'Pexels',

  // DevOps
  'docker': 'Docker',
  'kubernetes': 'Kubernetes',
  'jenkins': 'Jenkins',
  'circleci': 'CircleCI',
  'travisci': 'Travis CI',
  'gitlab-ci': 'GitLab CI',
  'github-actions': 'GitHub Actions',
  'terraform': 'Terraform',
  'ansible': 'Ansible',
  'puppet': 'Puppet',
  'chef': 'Chef',

  // Communication
  'zoom': 'Zoom',
  'teams': 'Teams',
  'webex': 'WebEx',
  'gotomeeting': 'GoToMeeting',
  'skype': 'Skype',
  'twilio': 'Twilio',
  'sendgrid': 'SendGrid',
  'mailchimp': 'Mailchimp',
  'mailgun': 'Mailgun',
} as const;

// =====================================
// Subdomain Tag Names Dictionary
// =====================================

export const SUBDOMAIN_TAG_NAMES: Record<string, string> = {
  // Documentation
  'docs': 'Documentation',
  'doc': 'Documentation',
  'documentation': 'Documentation',
  'guide': 'Guides',
  'guides': 'Guides',
  'help': 'Help',
  'support': 'Support',
  'wiki': 'Wiki',
  'learn': 'Learning',
  'tutorial': 'Tutorials',
  'tutorials': 'Tutorials',
  'manual': 'Manual',
  'kb': 'Knowledge Base',
  'faq': 'FAQ',

  // Development
  'api': 'API',
  'dev': 'Development',
  'developer': 'Developer',
  'developers': 'Developers',
  'sandbox': 'Sandbox',
  'staging': 'Staging',
  'test': 'Testing',
  'testing': 'Testing',
  'beta': 'Beta',
  'alpha': 'Alpha',
  'preview': 'Preview',
  'demo': 'Demo',
  'playground': 'Playground',

  // Infrastructure
  'app': 'Application',
  'apps': 'Applications',
  'console': 'Console',
  'dashboard': 'Dashboard',
  'admin': 'Admin',
  'portal': 'Portal',
  'my': 'My Account',
  'account': 'Account',
  'accounts': 'Accounts',
  'auth': 'Authentication',
  'login': 'Login',
  'signin': 'Sign In',
  'sso': 'SSO',

  // Content
  'blog': 'Blog',
  'news': 'News',
  'community': 'Community',
  'forum': 'Forum',
  'forums': 'Forums',
  'discuss': 'Discussions',
  'chat': 'Chat',

  // Commerce
  'shop': 'Shop',
  'store': 'Store',
  'marketplace': 'Marketplace',
  'checkout': 'Checkout',
  'pay': 'Payment',
  'payment': 'Payment',
  'billing': 'Billing',

  // Analytics
  'analytics': 'Analytics',
  'metrics': 'Metrics',
  'stats': 'Statistics',
  'status': 'Status',
  'monitor': 'Monitoring',
  'monitoring': 'Monitoring',

  // Regional
  'us': 'US',
  'eu': 'EU',
  'uk': 'UK',
  'ca': 'Canada',
  'au': 'Australia',
  'jp': 'Japan',
  'cn': 'China',
  'de': 'Germany',
  'fr': 'France',
  'es': 'Spain',
  'it': 'Italy',
  'br': 'Brazil',
  'in': 'India',

  // Git/VCS
  'git': 'Git',
  'svn': 'SVN',
  'hg': 'Mercurial',
  'cvs': 'CVS',
  'repo': 'Repository',
  'repos': 'Repositories',
  'code': 'Code',
  'source': 'Source',
  'src': 'Source',

  // CDN/Assets
  'cdn': 'CDN',
  'assets': 'Assets',
  'static': 'Static',
  'media': 'Media',
  'images': 'Images',
  'img': 'Images',
  'files': 'Files',
  'downloads': 'Downloads',
  'dl': 'Downloads',

  // Mobile
  'mobile': 'Mobile',
  'm': 'Mobile',
  'touch': 'Mobile',
  'ios': 'iOS',
  'android': 'Android',
  'app-store': 'App Store',
  'play': 'Play Store',
} as const;

// =====================================
// Common TLDs for extraction
// =====================================

const COMMON_TLDS = [
  'com', 'org', 'net', 'io', 'dev', 'app', 'co', 'ai', 'edu',
  'gov', 'mil', 'info', 'biz', 'name', 'pro', 'museum', 'tech',
  'xyz', 'online', 'site', 'store', 'blog', 'cloud', 'digital',
  'me', 'tv', 'fm', 'am', 'radio', 'live', 'studio', 'academy',
  'agency', 'business', 'company', 'enterprises', 'foundation',
  'institute', 'international', 'network', 'solutions', 'technology',
  'tools', 'works', 'zone', 'world', 'earth', 'space'
] as const;

const TWO_PART_TLDS = [
  'co.uk', 'co.jp', 'co.kr', 'co.nz', 'co.za', 'co.in', 'co.id',
  'com.au', 'com.br', 'com.cn', 'com.mx', 'com.tw', 'com.ar',
  'com.sg', 'com.hk', 'com.my', 'com.ph', 'com.vn', 'com.eg',
  'org.uk', 'org.au', 'org.nz', 'org.in', 'org.za', 'org.cn',
  'net.au', 'net.br', 'net.cn', 'net.in', 'net.nz', 'net.za',
  'gov.uk', 'gov.au', 'gov.in', 'gov.za', 'gov.cn', 'gov.sg',
  'edu.au', 'edu.cn', 'edu.in', 'edu.sg', 'edu.my', 'edu.za',
  'ac.uk', 'ac.jp', 'ac.kr', 'ac.nz', 'ac.za', 'ac.in'
] as const;

// Create a type-safe set for O(1) lookup
const TWO_PART_TLDS_SET = new Set<string>(TWO_PART_TLDS);

// =====================================
// Core Functions
// =====================================

/**
 * Generate a formatted tag name from a domain
 * Uses special cases dictionary for known domains
 */
export function generateTagFromDomain(domain: string): string {
  // Remove common TLDs and clean up
  const domainName = domain
    .toLowerCase()
    .replace(new RegExp(`\\.(${COMMON_TLDS.join('|')})(\\.[a-z]{2})?$`, 'i'), '');

  // Check special cases
  if (DOMAIN_SPECIAL_CASES[domainName]) {
    return DOMAIN_SPECIAL_CASES[domainName];
  }

  // Handle hyphenated domains (e.g., "google-cloud" -> "Google Cloud")
  if (domainName.includes('-')) {
    return domainName
      .split('-')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }

  // Default: Capitalize first letter
  return domainName.charAt(0).toUpperCase() + domainName.slice(1).toLowerCase();
}

/**
 * Generate a formatted tag name from a subdomain
 * Uses subdomain tag names dictionary for known patterns
 */
export function generateTagFromSubdomain(subdomain: string): string {
  const lowerSubdomain = subdomain.toLowerCase();

  // Check subdomain tag names
  if (SUBDOMAIN_TAG_NAMES[lowerSubdomain]) {
    return SUBDOMAIN_TAG_NAMES[lowerSubdomain];
  }

  // Handle hyphenated subdomains
  if (lowerSubdomain.includes('-')) {
    return lowerSubdomain
      .split('-')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }

  // Default: Capitalize first letter
  return subdomain.charAt(0).toUpperCase() + subdomain.slice(1).toLowerCase();
}

/**
 * Format a title for display (for bookmark titles)
 * Intelligently handles domain names and common patterns
 */
export function formatTitle(title: string, url?: string): string {
  // If title is empty or just a URL, try to generate from domain
  if (!title || title === url) {
    if (url) {
      try {
        const urlObj = new URL(url);
        const domain = urlObj.hostname.replace(/^www\./, '');
        return generateTagFromDomain(domain);
      } catch {
        // If URL parsing fails, fall back to original title
      }
    }
  }

  // Check if title looks like a domain name
  if (title && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(title)) {
    return generateTagFromDomain(title.replace(/^www\./, ''));
  }

  // If title is all lowercase or all uppercase, apply title case
  if (title === title.toLowerCase() || title === title.toUpperCase()) {
    return title
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  // Return original title if it's already formatted
  return title;
}

/**
 * Extract domain parts from a URL
 * Returns domain, subdomain, and full domain
 */
export function extractDomainParts(url: string): {
  domain: string;
  subdomain: string | null;
  fullDomain: string;
} | null {
  try {
    const urlObj = new URL(url);
    const fullDomain = urlObj.hostname.toLowerCase();

    // Remove www. prefix if present (www is not considered a meaningful subdomain)
    const withoutWww = fullDomain.replace(/^www\./, '');

    // Split into parts
    const parts = withoutWww.split('.');

    // Need at least 2 parts for a valid domain (name.tld)
    if (parts.length < 2) {
      return null;
    }

    // Handle different TLD lengths
    let domain: string;
    let subdomain: string | null = null;

    // Check for two-part TLDs
    const lastTwoParts = parts.slice(-2).join('.');

    if (TWO_PART_TLDS_SET.has(lastTwoParts) && parts.length >= 3) {
      // Has two-part TLD
      domain = parts.slice(-3).join('.');
      if (parts.length > 3) {
        subdomain = parts.slice(0, -3).join('.');
      }
    } else {
      // Regular TLD
      domain = parts.slice(-2).join('.');
      if (parts.length > 2) {
        subdomain = parts.slice(0, -2).join('.');
      }
    }

    return {
      domain,
      subdomain,
      fullDomain: withoutWww,
    };
  } catch {
    return null;
  }
}

/**
 * Generate a slug from a tag name
 * Ensures URL-safe format
 */
export function generateSlugFromTag(tagName: string): string {
  return tagName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '') // Remove invalid characters
    .replace(/\s+/g, '-')          // Replace spaces with hyphens
    .replace(/-+/g, '-')           // Replace multiple hyphens with single
    .replace(/^-|-$/g, '');        // Remove leading/trailing hyphens
}

/**
 * Check if a URL is a local/private address
 */
export function isLocalUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname.toLowerCase();

    // Check for localhost and local IPs
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('10.') ||
      hostname.startsWith('172.') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal')
    ) {
      return true;
    }

    // Check for IPv6 localhost
    if (hostname === '::1' || hostname === '::') {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

/**
 * Get brand color for a domain (for auto-tagging)
 * @param domain - The domain name
 * @returns Brand color hex code or null if not found
 */
export function getDomainBrandColor(domain: string): string | null {
  return getBrandColor(domain);
}

/**
 * Get brand color from URL (for auto-tagging)
 * @param url - The full URL
 * @returns Brand color hex code or null if not found
 */
export function getBrandColorFromDomain(url: string): string | null {
  return getBrandColorFromUrl(url);
}

/**
 * Get tag color for auto-tagging (brand color with fallback)
 * @param url - The bookmark URL
 * @param fallbackColors - Array of fallback colors to choose from
 * @returns Hex color code
 */
export function getTagColorForUrl(
  url: string,
  fallbackColors: readonly string[] = [
    '#EF4444', '#F97316', '#F59E0B', '#EAB308', '#84CC16',
    '#22C55E', '#10B981', '#06B6D4', '#3B82F6', '#6366F1',
    '#8B5CF6', '#A855F7', '#EC4899', '#F43F5E'
  ]
): string {
  // Try to get brand color first
  const brandColor = getBrandColorFromUrl(url);
  if (brandColor) {
    return brandColor;
  }

  // Fallback to a color based on domain hash for consistency
  try {
    const urlObj = new URL(url);
    const domain = urlObj.hostname.replace(/^www\./, '');

    // Generate a consistent color index based on domain hash
    let hash = 0;
    for (let i = 0; i < domain.length; i++) {
      const char = domain.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    const colorIndex = Math.abs(hash) % fallbackColors.length;
    return fallbackColors[colorIndex];
  } catch {
    // If URL parsing fails, return first fallback color
    return fallbackColors[0];
  }
}

// =====================================
// Type Exports
// =====================================

export type DomainSpecialCase = keyof typeof DOMAIN_SPECIAL_CASES;
export type SubdomainTagName = keyof typeof SUBDOMAIN_TAG_NAMES;

export interface DomainParts {
  domain: string;
  subdomain: string | null;
  fullDomain: string;
}
