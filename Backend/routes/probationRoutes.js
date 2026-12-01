const express = require("express");
const router = express.Router();
const probationController = require("../controllers/probationController");

router.get("/", probationController.getProbations);
router.get("/stats", probationController.getStats);
router.post("/", probationController.createProbation);
router.post("/init-all", probationController.initAllEmployees);
router.post("/run-reminder-sweep", probationController.runReminderSweep);
router.patch("/:id/confirm", probationController.confirmProbation);
router.patch("/:id/extend", probationController.extendProbation);
router.patch("/:id/terminate", probationController.terminateProbation);
router.delete("/:id", probationController.deleteProbation);

module.exports = router;
