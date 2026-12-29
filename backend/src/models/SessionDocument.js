import mongoose from "mongoose";

const codeCheckpointSchema = new mongoose.Schema(
  {
    savedAt: { type: Date, default: Date.now },
    language: { type: String, required: true },
    problemId: { type: String, default: "" },
    code: { type: String, required: true },
    trigger: { type: String, enum: ["autosave", "manual", "problem_switch"], default: "autosave" },
  },
  { _id: false }
);

const sessionDocumentSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: true,
      unique: true,
      index: true,
    },
    yjsState: {
      type: Buffer,
      default: null,
    },
    revision: {
      type: Number,
      default: 0,
      min: 0,
    },
    activeLanguage: {
      type: String,
      default: "javascript",
    },
    activeProblemId: {
      type: String,
      default: "",
    },
    codeByLanguage: {
      type: Map,
      of: String,
      default: () => new Map(),
    },
    history: {
      type: [codeCheckpointSchema],
      default: [],
    },
    sharedNotes: {
      type: String,
      default: "",
    },
    initialized: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

/** @type {import("mongoose").Model<any>} */
const SessionDocument =
  mongoose.models.SessionDocument || mongoose.model("SessionDocument", sessionDocumentSchema);

export default SessionDocument;
