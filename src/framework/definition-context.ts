import { createContext } from "solid-js";
import type { SettingsShape } from "./config/field";
import type { WidgetDefinition } from "../types";

/** What a widget's own tree reads of its definition: the settings shape and the one validate door. */
export interface DefinitionInfo {
  settings: SettingsShape;
  validate: WidgetDefinition<unknown>["validate"];
}

export const DefinitionContext = createContext<DefinitionInfo | null>(null);
