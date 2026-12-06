import { createComponent, untrack } from "solid-js";
import { type JSX } from "@solidjs/web";
import { type HostWidgetContext, WidgetCtx } from "../framework/hooks/use-widget-context";
import { STANDALONE_HOST } from "../framework/hooks/standalone-host";
import { I18nProvider } from "../framework/i18n/provider";
import { i18nOf, type TestLanguage } from "./tools";

export function WidgetLanguage(props: TestLanguage & { children: JSX.Element }): JSX.Element {
  const english = untrack(() => props.english);
  const ctx: HostWidgetContext = {
    ...STANDALONE_HOST,
    i18n: () => i18nOf(props),
  };
  return createComponent(WidgetCtx, {
    value: ctx,
    get children() {
      return createComponent(I18nProvider, {
        messages: english,
        get children() {
          return props.children;
        },
      });
    },
  });
}
