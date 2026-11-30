const express = require("express");
const router = express.Router();
const leaveBalanceController = require("../controllers/leaveBalanceController");

router.get("/", leaveBalanceController.getBalances);
router.get("/stats", leaveBalanceController.getStats);
router.post("/", leaveBalanceController.createBalance);
router.post("/init-all", leaveBalanceController.initAllEmployees);
router.post("/run-accrual", leaveBalanceController.runAccrual);
router.patch("/:id/adjust", leaveBalanceController.adjustBalance);
router.delete("/:id", leaveBalanceController.deleteBalance);

module.exports = router;
