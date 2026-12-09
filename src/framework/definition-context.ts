import { createContext } from "solid-js";
import type { SettingsShape } from "./config/field";
import type { DefinitionFields } from "../types";

/** What a widget's own tree reads of its definition: its name, settings, stored config and the one validate door. */
export interface DefinitionInfo {
  name: string;
  /** The manifest's icon, which a Head with no icon of its own draws. */
  icon?: string;
  settings: SettingsShape;
  configVersion: number;
  /** The config this instance stores now. */
  config: () => Record<string, unknown>;
  validate: DefinitionFields<unknown>["validate"];
}

export const DefinitionContext = createContext<DefinitionInfo | null>(null);
