const express = require("express");
const router = express.Router();
const workAuthorizationController = require("../controllers/workAuthorizationController");

router.get("/", workAuthorizationController.getAll);
router.get("/stats", workAuthorizationController.getStats);
router.post("/", workAuthorizationController.create);
router.post("/run-reminder-sweep", workAuthorizationController.runReminderSweep);
router.patch("/:id/renew", workAuthorizationController.renew);
router.patch("/:id/cancel", workAuthorizationController.cancel);
router.delete("/:id", workAuthorizationController.remove);

module.exports = router;
