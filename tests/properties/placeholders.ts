const names = (text: string) => [...new Set([...text.matchAll(/\{(\w+)\}/gu)].map(([, name]) => name))].sort().join();
export const hasPlaceholders = (english: string, translated: string) => names(english) === names(translated);
