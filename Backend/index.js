const express = require("express");
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const candidateRoutes = require("./routes/candidates");
const employeeRoutes = require("./routes/employeeRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const performanceRoutes = require("./routes/performanceRoutes");
const payrollRoutes = require("./routes/payrollRoutes");
const skillRoutes = require("./routes/skillRoutes");
const jobOpeningRoutes = require("./routes/jobOpeningRoutes");
const jobApplicationRoutes = require("./routes/jobApplicationRoutes");
const announcementRoutes = require("./routes/announcementRoutes");
const documentRoutes = require("./routes/documentRoutes");
const documentController = require("./controllers/documentController");
const attendanceAnalyticsRoutes = require("./routes/attendanceAnalyticsRoutes");
const reportRoutes = require("./routes/reportRoutes");
const reimbursementRoutes = require("./routes/reimbursementRoutes");
const policyRoutes = require("./routes/policyRoutes");
const aiRoutes = require("./routes/aiRoutes");
const pipelineRoutes = require("./routes/pipelineRoutes");
const pipelineController = require("./controllers/pipelineController");
const interviewRoutes = require("./routes/interviewRoutes");
const onboardingRoutes = require("./routes/onboardingRoutes");
const ticketRoutes = require("./routes/ticketRoutes");
const ticketController = require("./controllers/ticketController");
const offerRoutes = require("./routes/offerRoutes");
const offerController = require("./controllers/offerController");
const recruitmentAnalyticsRoutes = require("./routes/recruitmentAnalyticsRoutes");
const celebrationRoutes = require("./routes/celebrationRoutes");
const celebrationController = require("./controllers/celebrationController");
const leaveBalanceRoutes = require("./routes/leaveBalanceRoutes");
const leaveBalanceController = require("./controllers/leaveBalanceController");
const offboardingRoutes = require("./routes/offboardingRoutes");
const offboardingController = require("./controllers/offboardingController");
const probationRoutes = require("./routes/probationRoutes");
const probationController = require("./controllers/probationController");
const assetRoutes = require("./routes/assetRoutes");
const assetController = require("./controllers/assetController");
const attendanceAlertRoutes = require("./routes/attendanceAlertRoutes");
const attendanceAlertController = require("./controllers/attendanceAlertController");
const trainingRoutes = require("./routes/trainingRoutes");
const trainingController = require("./controllers/trainingController");
const workAuthorizationRoutes = require("./routes/workAuthorizationRoutes");
const workAuthorizationController = require("./controllers/workAuthorizationController");
const policyAckRoutes = require("./routes/policyAckRoutes");
const policyAckController = require("./controllers/policyAckController");
const reviewCycleRoutes = require("./routes/reviewCycleRoutes");
const reviewCycleController = require("./controllers/reviewCycleController");
const cors = require("cors");
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const mongoSanitize = require('express-mongo-sanitize');
const hpp = require('hpp');
const fs = require("fs");
const path = require("path");
// HTTP request logger (integrated with winston)
const morgan = require('morgan');
// Application-wide logger (winston) and error middleware
const logger = require('./utils/logger');
const errorHandler = require('./utils/errorHandler');
const notFound = require('./utils/notFound');
const Leave = require("./models/Leave");


dotenv.config();


connectDB();

const app = express();


// Security: set HTTP headers to sensible defaults
app.use(helmet());

// CORS: restrict origins via `CORS_ORIGINS` env var (comma-separated). If unset, allow all.
const allowedOrigins = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
const corsOptions = {
  origin: function(origin, callback) {
    // allow requests with no origin (e.g., mobile apps, curl)
    if (!origin) return callback(null, true);
    if (allowedOrigins.length === 0 || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  }
};
app.use(cors(corsOptions));
app.use(mongoSanitize());
app.use(hpp());
app.use(compression());

// Serve uploaded files from /uploads
app.use(express.static(path.join(__dirname, "uploads")));
// Parse JSON request bodies and URL-encoded forms
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiter: basic protection against brute-force and spiky traffic
const limiter = rateLimit({
  windowMs: (process.env.RATE_LIMIT_WINDOW_MINUTES ? parseInt(process.env.RATE_LIMIT_WINDOW_MINUTES) : 15) * 60 * 1000,
  max: process.env.RATE_LIMIT_MAX ? parseInt(process.env.RATE_LIMIT_MAX) : 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// HTTP request logging: morgan writes logs into winston for unified logging
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev', {
  stream: { write: (message) => logger.info(message.trim()) }
}));


app.use("/api/resume/:foldername/:filename", (req, res) => {
  const filename = req.params.filename;
  const foldername = req.params.foldername;
  const filepath = path.join(__dirname, `/${foldername}`, filename);
  res.sendFile(filepath);
});


app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}


app.use("/api/auth", authRoutes);
app.use("/api/subscription", require("./routes/subscriptionRoutes"));
app.use("/api", candidateRoutes);
app.use("/api", employeeRoutes);
app.use("/api", leaveRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/performance", performanceRoutes);
app.use("/api/payroll", payrollRoutes);
app.use("/api/skills", skillRoutes);
app.use("/api/job-openings", jobOpeningRoutes);
app.use("/api/job-applications", jobApplicationRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/reimbursements", reimbursementRoutes);
app.use("/api/policies", policyRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/pipelines", pipelineRoutes);
app.use("/api/interviews", interviewRoutes);
app.use("/api/onboarding", onboardingRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/offers", offerRoutes);
app.use("/api/recruitment-analytics", recruitmentAnalyticsRoutes);
app.use("/api/celebrations", celebrationRoutes);
app.use("/api/leave-balances", leaveBalanceRoutes);
app.use("/api/offboarding", offboardingRoutes);
app.use("/api/probations", probationRoutes);
app.use("/api/assets", assetRoutes);
app.use("/api/attendance-alerts", attendanceAlertRoutes);
app.use("/api/trainings", trainingRoutes);
app.use("/api/work-authorizations", workAuthorizationRoutes);
app.use("/api/policy-ack", policyAckRoutes);
app.use("/api/review-cycles", reviewCycleRoutes);
app.use("/api/attendance-analytics", attendanceAnalyticsRoutes);
app.use("/api/reports", reportRoutes);

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
  });
});

app.use(notFound);

// Centralized error handler (must come after all routes)
app.use(errorHandler);

// Optional: handle process-level errors to avoid silent crashes
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err.stack || err);
  // In many setups it's safer to crash and let a process manager restart the app
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Rejection:', reason);
});

const PORT = process.env.PORT || 5000;
// Start server and log via the configured logger
app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});

// Recruitment pipeline automation: periodically sweep for SLA-breached
// applications and auto-advance / flag them. Interval configurable via
// PIPELINE_SWEEP_MINUTES (default 60). Set to 0 to disable.
const sweepMinutes = process.env.PIPELINE_SWEEP_MINUTES
  ? parseInt(process.env.PIPELINE_SWEEP_MINUTES, 10)
  : 60;
if (sweepMinutes > 0) {
  setInterval(() => {
    pipelineController.runSlaSweep().catch((err) =>
      logger.error(`Scheduled SLA sweep failed: ${err.message}`)
    );
    // Expire stale sent offers in the same cadence.
    offerController.runExpirySweep().catch((err) =>
      logger.error(`Scheduled offer expiry sweep failed: ${err.message}`)
    );
    // Auto-escalate SLA-breached helpdesk tickets.
    ticketController.runEscalationSweep().catch((err) =>
      logger.error(`Scheduled ticket escalation sweep failed: ${err.message}`)
    );
    // Auto-send birthday & work-anniversary greetings for today's occasions.
    celebrationController.runCelebrationSweep().catch((err) =>
      logger.error(`Scheduled celebration sweep failed: ${err.message}`)
    );
    // Auto-email reminders for documents expiring soon or already expired.
    documentController.runExpiryReminderSweep().catch((err) =>
      logger.error(`Scheduled document expiry sweep failed: ${err.message}`)
    );
    // Accrue monthly leave for employees not yet accrued this month.
    leaveBalanceController.runMonthlyAccrual().catch((err) =>
      logger.error(`Scheduled leave accrual failed: ${err.message}`)
    );
    // Remind HR about exits past their last working day with clearance pending.
    offboardingController.runOffboardingReminderSweep().catch((err) =>
      logger.error(`Scheduled offboarding reminder sweep failed: ${err.message}`)
    );
    // Remind HR about probations reaching their end date (confirm / extend).
    probationController.runProbationReminderSweep().catch((err) =>
      logger.error(`Scheduled probation reminder sweep failed: ${err.message}`)
    );
    // Remind HR about assigned company assets past their return due date.
    assetController.runAssetReminderSweep().catch((err) =>
      logger.error(`Scheduled asset reminder sweep failed: ${err.message}`)
    );
    // Detect attendance anomalies and email HR a digest of new flags.
    attendanceAlertController.runAttendanceAlertSweep().catch((err) =>
      logger.error(`Scheduled attendance alert sweep failed: ${err.message}`)
    );
    // Lapse expired certs and remind HR about due/expiring trainings.
    trainingController.runTrainingReminderSweep().catch((err) =>
      logger.error(`Scheduled training reminder sweep failed: ${err.message}`)
    );
    // Expire lapsed contracts/visas and remind HR before they lapse.
    workAuthorizationController.runExpiryReminderSweep().catch((err) =>
      logger.error(`Scheduled work authorization sweep failed: ${err.message}`)
    );
    // Re-nudge employees who haven't acknowledged published policies.
    policyAckController.runPolicyReminderSweep().catch((err) =>
      logger.error(`Scheduled policy acknowledgement sweep failed: ${err.message}`)
    );
    // Nudge reviewers about incomplete performance reviews in active cycles.
    reviewCycleController.runReviewReminderSweep().catch((err) =>
      logger.error(`Scheduled review cycle sweep failed: ${err.message}`)
    );
  }, sweepMinutes * 60 * 1000);
  logger.info(
    `Pipeline SLA + offer expiry + ticket escalation + celebration + document expiry + leave accrual + offboarding reminder + probation reminder + asset reminder + attendance alert + training reminder + work authorization + policy acknowledgement + review cycle sweep scheduled every ${sweepMinutes} minute(s)`
  );
}
