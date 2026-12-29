import mongoose from "mongoose";

export const SESSION_STATUSES = [
  "provisioning",
  "waiting",
  "active",
  "completed",
  "failed",
  "expired",
];

export const ACTIVE_SESSION_STATUSES = ["waiting", "active"];

const sessionSchema = new mongoose.Schema(
  {
    problemId: {
      type: String,
      default: "",
      index: true,
    },
    problem: {
      type: String,
      required: true,
      trim: true,
    },
    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      required: true,
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    participant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: SESSION_STATUSES,
      default: "waiting",
      index: true,
    },
    callId: {
      type: String,
      default: "",
      index: true,
    },
    isPrivate: {
      type: Boolean,
      default: false,
      index: true,
    },
    inviteCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    language: {
      type: String,
      default: "javascript",
      enum: ["javascript", "python", "java", "cpp", "typescript"],
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 3 * 60 * 60 * 1000),
    },
    durationSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    sharedNotes: {
      type: String,
      default: "",
      maxlength: 20000,
    },
    interviewerNotes: {
      type: String,
      default: "",
      maxlength: 20000,
      select: false,
    },
    interviewerRating: {
      problemSolving: { type: Number, min: 0, max: 5, default: 0 },
      codeQuality: { type: Number, min: 0, max: 5, default: 0 },
      communication: { type: Number, min: 0, max: 5, default: 0 },
      recommendation: {
        type: String,
        enum: ["", "strong_hire", "hire", "lean_hire", "no_hire"],
        default: "",
      },
    },
    provisioningError: {
      type: String,
      default: "",
    },
    streamReady: {
      type: Boolean,
      default: false,
    },
    idempotencyKey: {
      type: String,
      sparse: true,
    },
  },
  { timestamps: true }
);

sessionSchema.index({ status: 1, isPrivate: 1, createdAt: -1 });
sessionSchema.index({ host: 1, status: 1, createdAt: -1 });
sessionSchema.index({ participant: 1, status: 1, createdAt: -1 });
sessionSchema.index({ expiresAt: 1, status: 1 });
sessionSchema.index(
  { host: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);

/** @type {import("mongoose").Model<any>} */
const Session = mongoose.models.Session || mongoose.model("Session", sessionSchema);

export default Session;
