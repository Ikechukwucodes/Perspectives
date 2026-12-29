import mongoose, { Schema } from "mongoose";

const refundRequestSchema = new Schema(
  {
    paymentId: {
      type: Schema.Types.ObjectId,
      ref: "Payment",
      required: true,
      unique: true,
    },
    requestedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, trim: true, maxlength: 500, required: true },
    status: { type: String, enum: ["requested"], default: "requested" },
  },
  { timestamps: true, versionKey: false },
);

export const RefundRequest =
  mongoose.models.RefundRequest ||
  mongoose.model("RefundRequest", refundRequestSchema);
