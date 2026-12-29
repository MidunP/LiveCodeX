import { z } from "zod";
import mongoose from "mongoose";

export const objectIdSchema = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid session ID format");

export const createSessionSchema = z.object({
  problemId: z.string().trim().min(1).max(120).optional(),
  problem: z.string().trim().min(1, "Problem title or ID is required").max(160).optional(),
  difficulty: z
    .string()
    .transform((v) => v.toLowerCase())
    .pipe(z.enum(["easy", "medium", "hard"]))
    .optional(),
  isPrivate: z.boolean().optional().default(false),
  language: z
    .enum(["javascript", "python", "java", "cpp", "typescript"])
    .optional()
    .default("javascript"),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});

export const joinByCodeSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .min(4, "Invite code is required")
    .max(24)
    .transform((v) => v.toUpperCase()),
});

export const switchProblemSchema = z.object({
  problemId: z.string().trim().min(1, "Problem ID is required").max(120),
});

export const updateNotesSchema = z.object({
  notes: z.string().max(20000, "Notes cannot exceed 20,000 characters"),
  rating: z
    .object({
      problemSolving: z.number().min(0).max(5).optional(),
      codeQuality: z.number().min(0).max(5).optional(),
      communication: z.number().min(0).max(5).optional(),
      recommendation: z.enum(["", "strong_hire", "hire", "lean_hire", "no_hire"]).optional(),
    })
    .optional(),
});

export const updateSharedNotesSchema = z.object({
  sharedNotes: z.string().max(20000, "Shared notes cannot exceed 20,000 characters"),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(100).optional().default(""),
  difficulty: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === "" || ["easy", "medium", "hard"].includes(v), "Invalid difficulty filter")
    .optional()
    .default(""),
  status: z.string().trim().toLowerCase().optional().default(""),
});
