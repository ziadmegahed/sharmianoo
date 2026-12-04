export const WEBSITE_LANGUAGE_STORAGE_KEY = 'sharmianoo-language'

export type WebsiteLanguage = 'it' | 'en'

export function isWebsiteLanguage(value: unknown): value is WebsiteLanguage {
  return value === 'it' || value === 'en'
}
