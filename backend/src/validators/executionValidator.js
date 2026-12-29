import { z } from "zod";
import mongoose from "mongoose";

export const runExecutionSchema = z.object({
  language: z.string().trim().min(1, "Language is required"),
  code: z.string().min(1, "Source code is required"),
  stdin: z.string().max(32768).optional().default(""),
  problemId: z.string().trim().max(120).optional(),
  useCustomInput: z.boolean().optional().default(false),
});

export const submitExecutionSchema = z.object({
  language: z.string().trim().min(1, "Language is required"),
  code: z.string().min(1, "Source code is required"),
  problemId: z.string().trim().min(1, "Problem ID is required").max(120),
  sessionId: z
    .string()
    .refine((v) => !v || mongoose.Types.ObjectId.isValid(v), "Invalid session ID")
    .optional()
    .nullable(),
});

export const updatePreferencesSchema = z.object({
  fontSize: z.number().int().min(11).max(24).optional(),
  tabSize: z.union([z.literal(2), z.literal(4)]).optional(),
  wordWrap: z.enum(["on", "off"]).optional(),
  minimap: z.boolean().optional(),
  defaultLanguage: z.enum(["javascript", "python", "java", "cpp", "typescript"]).optional(),
});
