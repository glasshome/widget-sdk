import { type JSX } from "@solidjs/web";

export interface WidgetEmptyStateConfig {
  icon: JSX.Element;
  title: string;
  message?: string;
}
