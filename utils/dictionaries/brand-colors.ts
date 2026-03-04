// @/utils/dictionaries/brand-colors.ts

/**
 * Brand colors for auto-tagging functionality
 * Maps company/domain names to their brand hex colors
 */

export const BRAND_COLORS: Record<string, string> = {
  abc: '#000000',
  adobe: '#FF0000',
  amazon: '#FF9900',
  amc: '#000000',
  anthropic: '#DE7356',
  apple: '#A2AAAD',
  asus: '#00529c',
  atlassian: '#172B4D',
  aws: '#FF9900',
  bbc: '#000000',
  bitdefender: '#006DFF',
  bitwarden: '#3C8DBC',
  bluejeans: '#0057CB',
  broadcom: '#CC092F',
  cbs: '#000000',
  chatgpt: '#74AA9C',
  checkpoint: '#EE0C5D',
  cisco: '#00BCEB',
  claude: '#DE7356',
  clari: '#00D7B8',
  cloudflare: '#FC7C1E',
  cnn: '#EC1C2E',
  crowdstrike: '#EC0000',
  cyberark: '#4AC7F4',
  cylance: '#69D03C',
  darktrace: '#F68B27',
  datadog: '#632CA6',
  detroitlions: '#0076B6',
  detroitpistons: '#C8102E',
  detroitredwings: '#C8102E',
  detroittigers: '#0C2C56',
  discord: '#8C9EFF',
  digitalocean: '#0080FF',
  disney: '#01147C',
  django: '#064B35',
  docker: '#1D63ED',
  ebay: '#F5AF02',
  elastic: '#F9B110',
  eset: '#0096A1',
  espn: '#E52534',
  exabeam: '#009D00',
  facebook: '#1877F2',
  force: '#00A1E0',
  fortinet: '#DA291C',
  fox: '#003998',
  github: '#000000',
  gitlab: '#E24329',
  google: '#4285F4',
  googlemeet: '#E94235',
  hbo: '#000000',
  history: '#F7C240',
  homeassistant: '#2196F3',
  hpe: '#01A982',
  icloud: '#4084F4',
  instagram: '#E1306C',
  intuit: '#236CFF',
  jitsi: '#FFA737',
  kasm: '#1A9BD7',
  kasmworkspaces: '#1A9BD7',
  kaspersky: '#00A88E',
  kubernetes: '#326CE5',
  leagueoflegends: '#C89B3C',
  lol: '#C89B3C',
  linkedin: '#0077B5',
  malwarebytes: '#0D3ECC',
  marvel: '#F0141E',
  mattermost: '#1875F0',
  microsoft: '#00A3EE',
  'teams.microsoft': '#3D45AF',
  mozilla: '#000000',
  ndit: '#1BC9D9',
  netbox: '#00F2D4',
  netflix: '#E50914',
  networkdownit: '#1BC9D9',
  newegg: '#F05B24',
  nodejs: '#66CC33',
  norton: '#FFE01A',
  nvidia: '#76B900',
  openai: '#74AA9C',
  oracle: '#C74634',
  okta: '#007FC9',
  paloaltonetworks: '#FA582D',
  paramount: '#000A3B',
  pbs: '#2638C4',
  pinterest: '#E60023',
  portainer: '#13BEF9',
  postman: '#FF6C37',
  primevideo: '#0779FF',
  prometheus: '#E6522C',
  proofpoint: '#000000',
  proxmox: '#E57000',
  puppet: '#FFAA1A',
  razer: '#44D62C',
  react: '#0081A3',
  reddit: '#FF4500',
  reolink: '#0050E2',
  riot: '#D22A36',
  riotgames: '#D22A36',
  salesforce: '#00A1E0',
  'lightning.force.com': '#00A1E0',
  sap: '#006BB8',
  servicenow: '#293E40',
  shadcn: '#000000',
  snowflake: '#00A1D9',
  sophos: '#005BC8',
  spotify: '#1DB954',
  starbucks: '#006241',
  supermicro: '#003A70',
  symantec: '#FFCC00',
  tableau: '#538A9C',
  tailwindcss: '#06b6d4',
  termius: '#2C376E',
  tesla: '#E31937',
  trendmicro: '#D8121B',
  twitch: '#8956FB',
  twitter: '#000000',
  ubuntu: '#F47421',
  ui: '#006FFF',
  vmware: '#717074',
  walmart: '#0071ce',
  webex: '#3066FA',
  wireshark: '#0970E2',
  workday: '#3069B5',
  youtube: '#FF0000',
  zendesk: '#03363d',
  zoho: '#E42527',
  zoom: '#0B5CFF',
  zscaler: '#236BF5',
} as const;

/**
 * Get brand color for a domain
 * @param domain - The domain name (e.g., 'docker', 'google')
 * @returns The hex color code or null if not found
 */
export function getBrandColor(domain: string): string | null {
  const normalizedDomain = domain.toLowerCase().replace(/\./g, '');
  return BRAND_COLORS[normalizedDomain] || null;
}

/**
 * Extract domain from URL and get brand color
 * @param url - The full URL
 * @returns The hex color code or null if not found
 */
export function getBrandColorFromUrl(url: string): string | null {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname;

    // Remove www. prefix if present
    const cleanHostname = hostname.replace(/^www\./, '');

    // Extract main domain (remove subdomains)
    const parts = cleanHostname.split('.');
    const mainDomain = parts.length >= 2 ? parts[parts.length - 2] : parts[0];

    return getBrandColor(mainDomain);
  } catch {
    console.warn('Invalid URL provided to getBrandColorFromUrl:', url);
    return null;
  }
}

/**
 * Check if a domain has a brand color
 * @param domain - The domain name
 * @returns True if the domain has a brand color
 */
export function hasBrandColor(domain: string): boolean {
  return getBrandColor(domain) !== null;
}

/**
 * Get all available brand domains
 * @returns Array of all domains that have brand colors
 */
export function getAllBrandDomains(): string[] {
  return Object.keys(BRAND_COLORS);
}
