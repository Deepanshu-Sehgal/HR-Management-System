const express = require("express");
const router = express.Router();
const attendanceAlertController = require("../controllers/attendanceAlertController");

router.get("/", attendanceAlertController.getAlerts);
router.get("/stats", attendanceAlertController.getStats);
router.get("/preview", attendanceAlertController.previewAnomalies);
router.post("/run-sweep", attendanceAlertController.runSweep);
router.patch("/:id/ack", attendanceAlertController.acknowledgeAlert);
router.patch("/:id/resolve", attendanceAlertController.resolveAlert);
router.delete("/:id", attendanceAlertController.deleteAlert);

module.exports = router;
