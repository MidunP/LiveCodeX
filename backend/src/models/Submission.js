import mongoose from "mongoose";

const testCaseResultSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true },
    isPublic: { type: Boolean, default: true },
    passed: { type: Boolean, required: true },
    input: { type: String, default: "" },
    expected: { type: String, default: "" },
    actual: { type: String, default: "" },
    error: { type: String, default: "" },
    executionTime: { type: Number, default: null },
  },
  { _id: false }
);

const submissionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      default: null,
      index: true,
    },
    problemId: {
      type: String,
      required: true,
      index: true,
    },
    language: {
      type: String,
      required: true,
      enum: ["javascript", "python", "java", "cpp", "typescript"],
    },
    code: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
      enum: [
        "accepted",
        "wrong_answer",
        "compilation_error",
        "runtime_error",
        "time_limit_exceeded",
        "service_unavailable",
      ],
    },
    passedTests: {
      type: Number,
      default: 0,
    },
    totalTests: {
      type: Number,
      default: 0,
    },
    executionTime: {
      type: Number,
      default: null,
    },
    memory: {
      type: Number,
      default: null,
    },
    stdout: {
      type: String,
      default: "",
    },
    stderr: {
      type: String,
      default: "",
    },
    compileOutput: {
      type: String,
      default: "",
    },
    testResults: {
      type: [testCaseResultSchema],
      default: [],
    },
  },
  { timestamps: true }
);

submissionSchema.index({ userId: 1, problemId: 1, createdAt: -1 });
submissionSchema.index({ sessionId: 1, createdAt: -1 });
submissionSchema.index({ userId: 1, createdAt: -1 });

/** @type {import("mongoose").Model<any>} */
const Submission = mongoose.models.Submission || mongoose.model("Submission", submissionSchema);

export default Submission;
