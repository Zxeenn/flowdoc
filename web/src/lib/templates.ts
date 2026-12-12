import { z } from "zod";
import { templateSchema } from "./schema";

export const templateBody = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  description: z.string().trim().max(500).optional(),
  schema_json: templateSchema,
});
export const issuesOf = (e: z.ZodError) => e.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
