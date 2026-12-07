const express = require("express");
const router = express.Router();
const trainingController = require("../controllers/trainingController");

router.get("/", trainingController.getTrainings);
router.get("/stats", trainingController.getStats);
router.post("/", trainingController.createTraining);
router.post("/assign-all", trainingController.assignAll);
router.post("/run-reminder-sweep", trainingController.runReminderSweep);
router.patch("/:id/status", trainingController.updateStatus);
router.patch("/:id/renew", trainingController.renewTraining);
router.delete("/:id", trainingController.deleteTraining);

module.exports = router;
