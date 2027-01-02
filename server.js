const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const morgan = require("morgan"); // রিকোয়েস্ট লগিংয়ের জন্য
const connectDB = require("./config/db");

// ১. কনফিগারেশন লোড (Environment Variables)
dotenv.config();

// ২. ডাটাবেস কানেকশন
connectDB();

// ৩. রুট ফাইলগুলি ইমপোর্ট করা হচ্ছে
const authRoutes = require("./routes/authRoutes");
const teacherRoutes = require("./routes/teacherRoutes");
const routineRoutes = require("./routes/routineRoutes");
const assignmentRoutes = require("./routes/assignmentRoutes");
const reportRoutes = require("./routes/reportRoutes");
const branchRoutes = require("./routes/branchRoutes");
const classRoutes = require("./routes/classRoutes");
const subjectRoutes = require("./routes/subjectRoutes");
const responsibilityTypeRoutes = require("./routes/responsibilityTypeRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const userRoutes = require("./routes/userRoutes");
const classPerformanceRoutes = require("./routes/classPerformanceRoutes");
const incrementRoutes = require("./routes/incrementRoutes");
const teacherEvaluationRoutes = require("./routes/teacherEvaluationRoutes");
const payrollRoutes = require("./routes/payrollRoutes");
const settingsRoutes = require("./routes/settingsRoutes");

const app = express();

// ৪. মিডেলওয়্যার সেটআপ
const parseOrigins = (...values) =>
  values
    .filter(Boolean)
    .flatMap((value) => value.split(","))
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

const allowedOrigins = [
  ...new Set(
    parseOrigins(
      process.env.CORS_ORIGIN,
      process.env.CLIENT_URL,
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
      "http://localhost,http://localhost:5173,http://localhost:4173",
      "https://localhost,https://localhost:5173,https://localhost:4173",
      "capacitor://localhost,ionic://localhost",
      "https://frii-examiner.vercel.app",
      "https://teachers.frii.edu.bd",
      "https://exam.smarteducationbd.com"
    )
  ),
];

app.use(
  cors({
    origin(origin, callback) {
      const normalizedOrigin = origin?.replace(/\/$/, "");

      if (!normalizedOrigin || allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      const error = new Error(`Not allowed by CORS: ${origin}`);
      error.statusCode = 403;
      return callback(error);
    },
    credentials: true,
  })
);
app.use(express.json()); // রিকোয়েস্ট বডি পার্স করার জন্য
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev")); // ডেভেলপমেন্ট মোডে রিকোয়েস্ট লগ করবে
}

// ৫. API রুট সেটআপ (Neural Matrix Endpoints)
app.use("/api/auth", authRoutes);
app.use("/api/teachers", teacherRoutes); // শিক্ষক ডিলিট ও প্রোফাইল রুট এখানে
app.use("/api/routines", routineRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/branches", branchRoutes);
app.use("/api/classes", classRoutes);
app.use("/api/subjects", subjectRoutes);
app.use("/api/responsibility-types", responsibilityTypeRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/users", userRoutes);
app.use("/api/class-performance", classPerformanceRoutes);
app.use("/api/increment", incrementRoutes);
app.use("/api/teacher-evaluations", teacherEvaluationRoutes);
app.use("/api/payroll", payrollRoutes);
app.use("/api/settings", settingsRoutes);

// ৬. রুট রাউট
app.get("/", (req, res) => {
  res.send("Teacher Management Platform API (Neural Matrix) is active.");
});

// ৭. অ্যাডভান্সড এরর হ্যান্ডলিং মিডেলওয়্যার
// এটি ফ্রন্টএন্ডে "Internal Protocol Error" মেসেজ পাঠাতে সাহায্য করবে
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || (res.statusCode === 200 ? 500 : res.statusCode);
  console.error(`[Matrix Error]: ${err.message}`);
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Protocol Error: Matrix Link Interrupted.",
    stack: process.env.NODE_ENV === "production" ? null : err.stack,
  });
});

// ৮. সার্ভার লিসেনিং
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(
    `🚀 Server synchronized in ${
      process.env.NODE_ENV || "development"
    } mode on port ${PORT}`
  );
});

// ৯. আনহ্যান্ডেলড রিজেকশন হ্যান্ডলিং (সার্ভার ক্রাশ হওয়া রোধ করতে)
process.on("unhandledRejection", (err, promise) => {
  console.log(`Error: ${err.message}`);
  // সার্ভার গ্রেসফুলি বন্ধ করা
  server.close(() => process.exit(1));
});
