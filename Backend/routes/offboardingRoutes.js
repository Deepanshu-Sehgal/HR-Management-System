const express = require("express");
const router = express.Router();
const offboardingController = require("../controllers/offboardingController");

router.post("/", offboardingController.createOffboarding);
router.get("/", offboardingController.getOffboardings);
router.get("/stats", offboardingController.getStats);
router.post("/run-reminder-sweep", offboardingController.runReminderSweep);
router.get("/:id", offboardingController.getOffboardingById);
router.post("/:id/tasks", offboardingController.addTask);
router.patch("/:id/tasks/:taskId", offboardingController.updateTaskStatus);
router.delete("/:id", offboardingController.deleteOffboarding);

module.exports = router;
