import { z } from "zod";
import { compileShape, type SettingsShape } from "./config/field";

/** A settings shape as JSON Schema, each field's `.meta()` merged into its node so the form renderer reads its custom types. */
export function writeFormSchema(shape: SettingsShape): object {
  return z.toJSONSchema(compileShape(shape), {
    override: (ctx) => {
      const meta = z.globalRegistry.get(ctx.zodSchema);
      if (meta && typeof meta === "object" && Object.keys(meta).length > 0) {
        return { ...ctx.jsonSchema, ...meta };
      }
      return ctx.jsonSchema;
    },
  });
}
