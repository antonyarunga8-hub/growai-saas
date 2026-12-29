const PATTERN = /\{\{\s*([^{}\n]{1,40}?)\s*\}\}/g;
/** The names between double braces, each once, in the order they appear. */
export const placeholders = (text: string) => [...new Set([...text.matchAll(PATTERN)].map((m) => m[1]))];
/** Names without a value stay as they are, so nothing goes missing unseen. */
export const fillPlaceholders = (text: string, values: Record<string, string>) => text.replace(PATTERN, (all, name: string) => (Object.hasOwn(values, name) && values[name].trim() ? values[name].trim() : all));
