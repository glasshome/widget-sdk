import { createComponent, createContext } from "solid-js";
import { type JSX } from "@solidjs/web";
import type { ImagePresetSource } from "./config";

export type ImagePresets = Readonly<Record<string, ImagePresetSource>>;

const declared = new WeakMap<object, ImagePresets>();

export const ImagePresetsContext = createContext<ImagePresets>({});

export function declareImagePresets(schema: object, presets: ImagePresets): void {
  declared.set(schema, presets);
}

export const presetsDeclaredBy = (node: object): ImagePresets | undefined => declared.get(node);

export function ImagePresetsProvider(props: { presets: ImagePresets; children: JSX.Element }) {
  return createComponent(ImagePresetsContext, {
    value: props.presets,
    get children() {
      return props.children;
    },
  });
}
