import mongoose from "mongoose";

const solvedProblemSchema = new mongoose.Schema(
  {
    problemId: { type: String, required: true },
    language: { type: String, default: "javascript" },
    solvedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userPreferencesSchema = new mongoose.Schema(
  {
    fontSize: { type: Number, default: 14, min: 11, max: 24 },
    tabSize: { type: Number, default: 2, enum: [2, 4] },
    wordWrap: { type: String, default: "on", enum: ["on", "off"] },
    minimap: { type: Boolean, default: false },
    defaultLanguage: {
      type: String,
      default: "javascript",
      enum: ["javascript", "python", "java", "cpp", "typescript"],
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    profileImage: {
      type: String,
      default: "",
    },
    clerkId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    bookmarks: {
      type: [String],
      default: [],
    },
    solvedProblems: {
      type: [solvedProblemSchema],
      default: [],
    },
    preferences: {
      type: userPreferencesSchema,
      default: () => ({}),
    },
  },
  { timestamps: true }
);

/** @type {import("mongoose").Model<any>} */
const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
