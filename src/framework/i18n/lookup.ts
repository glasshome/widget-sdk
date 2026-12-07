import { formatMessage } from "@glasshome/widget-contract/i18n-format";
import { messageEnv, messageOf, type WidgetI18n } from "./context";

/** Reads one catalog key's text in the instance's language; none when the widget has no catalog or no such key. */
export function catalogLookup(
  current: WidgetI18n | undefined,
): ((key: string) => string | undefined) | undefined {
  const catalog = current?.catalog;
  if (!current || !catalog) return undefined;
  return (key) => {
    const message = messageOf(catalog, key);
    return message
      ? formatMessage(message, {}, messageEnv(current.language, current.formatting))
      : undefined;
  };
}
