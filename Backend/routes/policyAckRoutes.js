const express = require("express");
const router = express.Router();
const policyAckController = require("../controllers/policyAckController");

// Policies
router.get("/policies", policyAckController.getPolicies);
router.post("/policies", policyAckController.createPolicy);
router.patch("/policies/:id/publish", policyAckController.publishPolicy);
router.patch("/policies/:id/archive", policyAckController.archivePolicy);
router.delete("/policies/:id", policyAckController.deletePolicy);

// Acknowledgements
router.get("/acks", policyAckController.getAcknowledgements);
router.post("/acks/:id/acknowledge", policyAckController.acknowledge);

// Stats + automation
router.get("/stats", policyAckController.getStats);
router.post("/run-reminder-sweep", policyAckController.runReminderSweep);

module.exports = router;
