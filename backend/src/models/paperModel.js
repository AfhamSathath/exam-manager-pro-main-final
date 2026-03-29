import mongoose from "mongoose";

const paperSchema = new mongoose.Schema(
  {
    year: {
      type: String,
      required: [true, "Please select the academic year"],
      enum: ["1st Year", "2nd Year", "3rd Year"],
    },
    semester: {
      type: String,
      required: [true, "Please select the semester"],
      enum: ["1st Semester", "2nd Semester"],
    },
    courseName: {
      type: String,
      required: [true, "Please select the course name"],
    },
    paperType: {
      type: String,
      required: [true, "Please select the paper type"],
      enum: ["exam", "assessment"],
    },
    pdfUrl: {
      type: String,
      required: [true, "PDF file is required"],
    },
    // For approved version (when examiner approves, lecturer can upload another version)
    approvedPdfUrl: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      default: "draft",
      enum: [
        "draft",                // Lecturer sets paper
        "under_supervision",    // Sent to under supervision reviewer
        "supervisor_approved",  // Supervisor approved, lecturer assigns examiner
        "pending_moderation",   // Under supervision accepted, waiting Examiner
        "revision_required",    // Reviewer requests changes
        "pending_approval",     // Examiner approved, waiting HOD
        "approved",             // HOD approved
        "rejected",             // Rejected by reviewer/examiner/HOD
        "printed",              // Paper sent to print
      ],
    },
    lecturerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    supervisorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    examinerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    currentVersion: {
      type: Number,
      default: 1,
    },
    signatures: {
      type: [
        {
          role: String,
          userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          name: String,
          action: String,
          comment: String,
          signedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    supervisorEmail: {
      type: String,
      trim: true,
      default: "",
    },
    moderationComments: {
      type: [
        {
          commentByName: String, // Examiner name
          comment: String,
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

const Paper = mongoose.model("Paper", paperSchema);

export default Paper;
