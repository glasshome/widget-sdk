import { imagePreset, imageUrl } from "@glasshome/ui/solid";
import { useContext } from "solid-js";
import { ImagePresetsContext } from "./image-presets";

/** The URL a `field.image` value shows: a preset the widget's settings declare, or the uploaded image. */
export function imageSrc(value: string | null | undefined): string | undefined {
  const key = imagePreset(value);
  if (key === undefined) return imageUrl(value);
  const presets = useContext(ImagePresetsContext);
  return Object.hasOwn(presets, key) ? presets[key]?.src : undefined;
}
