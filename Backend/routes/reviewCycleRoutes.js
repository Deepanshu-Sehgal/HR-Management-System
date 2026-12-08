const express = require("express");
const router = express.Router();
const reviewCycleController = require("../controllers/reviewCycleController");

// Cycles
router.get("/cycles", reviewCycleController.getCycles);
router.post("/cycles", reviewCycleController.createCycle);
router.patch("/cycles/:id/launch", reviewCycleController.launchCycle);
router.patch("/cycles/:id/close", reviewCycleController.closeCycle);
router.delete("/cycles/:id", reviewCycleController.deleteCycle);

// Review tasks
router.get("/tasks", reviewCycleController.getTasks);
router.patch("/tasks/:id", reviewCycleController.updateTask);

// Stats + automation
router.get("/stats", reviewCycleController.getStats);
router.post("/run-reminder-sweep", reviewCycleController.runReminderSweep);

module.exports = router;
