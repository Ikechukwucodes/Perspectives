import mongoose, { Schema } from "mongoose";

const patientReviewSchema = new Schema(
  {
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ["unreviewed", "reviewed", "follow_up"],
      required: true,
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true, versionKey: false },
);

const platformSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    supportEmail: { type: String, trim: true, maxlength: 254, default: "" },
    platformNotice: { type: String, trim: true, maxlength: 1000, default: "" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false },
);

export const AdminPatientReview =
  mongoose.models.AdminPatientReview ||
  mongoose.model("AdminPatientReview", patientReviewSchema);
export const PlatformSettings =
  mongoose.models.PlatformSettings ||
  mongoose.model("PlatformSettings", platformSettingsSchema);
