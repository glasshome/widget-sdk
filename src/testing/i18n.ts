import { createComponent, untrack } from "solid-js";
import { type JSX } from "@solidjs/web";
import { type ReactiveWidgetContext, WidgetCtx } from "../framework/hooks/use-widget-context";
import { I18nProvider } from "../framework/i18n/provider";
import { i18nOf, type TestLanguage } from "./tools";

export function WidgetLanguage(props: TestLanguage & { children: JSX.Element }): JSX.Element {
  const english = untrack(() => props.english);
  const ctx: ReactiveWidgetContext = {
    updateConfig: () => {},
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
