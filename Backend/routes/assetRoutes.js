const express = require("express");
const router = express.Router();
const assetController = require("../controllers/assetController");

router.get("/", assetController.getAssets);
router.get("/stats", assetController.getStats);
router.post("/", assetController.createAsset);
router.post("/run-reminder-sweep", assetController.runReminderSweep);
router.patch("/:id/assign", assetController.assignAsset);
router.patch("/:id/return", assetController.returnAsset);
router.patch("/:id/retire", assetController.retireAsset);
router.delete("/:id", assetController.deleteAsset);

module.exports = router;
