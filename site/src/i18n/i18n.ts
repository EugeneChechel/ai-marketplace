import en from "./en.json";

export type MessageKey = keyof typeof en;

/** Returns interface text, replacing `{name}` placeholders with parameters. */
export function t(
  key: MessageKey,
  params: Record<string, string> = {},
): string {
  return en[key].replace(
    /\{(\w+)\}/g,
    (placeholder, name: string) => params[name] ?? placeholder,
  );
}
