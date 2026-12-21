const path = require("path");
const fs = require("fs");
const Leave = require("../models/Leave");
const { sendEmail } = require("../utils/email");
const { displayRange, parseRange, leavesOnDay, withTeamOverlaps } = require("../utils/leaveDates");


exports.getLeaveData = async (req, res) => {
  try {
    const requests = await Leave.find(req.body).lean();
    if (req.body.status === "Approved") {
      return res.json(requests.map((leave) => ({
        ...leave,
        calendarRange: parseRange(leave.leavedate),
      })));
    }
    if (req.body.status !== "Pending" || !requests.length) return res.json(requests);

    const approved = await Leave.find({ status: "Approved" })
      .select("name department email leavedate")
      .lean();
    res.json(withTeamOverlaps(requests, approved));
  } catch (error) {
    console.error("Error fetching leave data:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};


exports.createLeave = async (req, res) => {
  try {
    const { name, department, leavedate1, leavedate2, reason } = req.body;
    const leavedate = displayRange(leavedate1, leavedate2);

    const resumeFile = req.files["resume"] ? req.files["resume"][0] : null;
    const imageFile = req.files["image"] ? req.files["image"][0] : null;

    if (!resumeFile) {
      return res.status(400).json({ message: "Resume is required" });
    }
    if (!imageFile) {
      return res.status(400).json({ message: "Image is required" });
    }

    const resumeFileName = `${Date.now()}-${resumeFile.originalname}`;
    const resumePath = path.join(__dirname, "..", "uploads", resumeFileName);
    const imageFileName = `${Date.now()}-${imageFile.originalname}`;
    const imagePath = path.join(__dirname, "..", "uploads", imageFileName);

    fs.renameSync(resumeFile.path, resumePath);
    fs.renameSync(imageFile.path, imagePath);

    const datee = new Date().toLocaleDateString();
    const leaveEmail = req.user.role === "employee" ? req.user.email : req.body.email;
    const newLeave = new Leave({
      name,
      department,
      leavedate,
      date: datee,
      reason,
      status: "Pending",
      email: leaveEmail,
      resume: resumeFileName,
      image: imageFileName,
    });

    await newLeave.save();

    if (leaveEmail) {
      try {
        await sendEmail({
          to: leaveEmail,
          subject: "Leave Request Submitted",
          text: `Your leave request for ${leavedate} has been submitted and is currently pending approval.`,
          html: `<p>Hello ${name},</p><p>Your leave request for <strong>${leavedate}</strong> has been submitted successfully and is pending approval.</p><p>Reason: ${reason}</p>`,
        });
      } catch (emailError) {
        console.error("Leave email notification failed:", emailError);
      }
    }

    res.status(201).json({ message: "Leave saved successfully", resumePath });
  } catch (error) {
    console.error("Error saving leave:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};


exports.updateLeave = async (req, res) => {
  const leaveId = req.params.id;
  const body = req.body;
  console.log(req.body, "leave update payload");

  try {
    const leave = await Leave.findById(leaveId);
    if (!leave) {
      return res.status(404).json({ message: "Leave request not found" });
    }

    const updateBody = { ...body };
    if (body.status === "Approved" || body.status === "Rejected") {
      updateBody.approvedAt = new Date().toLocaleDateString();
    }

    const updatedLeave = await Leave.findByIdAndUpdate(leaveId, updateBody, { new: true });

    if (updatedLeave?.email && body.status) {
      try {
        await sendEmail({
          to: updatedLeave.email,
          subject: `Leave Request ${body.status}`,
          text: `Your leave request has been ${body.status.toLowerCase()}.`,
          html: `<p>Hello ${updatedLeave.name || "Team Member"},</p><p>Your leave request has been <strong>${body.status}</strong>.</p>${body.reviewComment ? `<p>Comment: ${body.reviewComment}</p>` : ""}`,
        });
      } catch (emailError) {
        console.error("Leave status email notification failed:", emailError);
      }
    }

    res.status(200).json({ message: "Leave request updated successfully" });
  } catch (error) {
    console.error("Error updating leave request:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};


exports.filterbydate = async (req, res) => {
  try {
    const range = parseRange(req.body.date);
    if (!range || range.start !== range.end) {
      return res.status(400).json({ message: "Select a valid calendar date" });
    }
    const approved = await Leave.find({ status: "Approved" })
      .select("name department image leavedate")
      .lean();
    res.json(leavesOnDay(approved, range.start));
  } catch (error) {
    console.error("Error fetching leave records:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

exports.getLeaveSummary = async (req, res) => {
  try {
    const summary = await Leave.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
        },
      },
    ]);

    const counts = {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
    };

    summary.forEach((item) => {
      const statusKey = item._id ? item._id.toLowerCase() : "unknown";
      counts[statusKey] = item.count;
      counts.total += item.count;
    });

    res.status(200).json(counts);
  } catch (error) {
    console.error("Error fetching leave summary:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};
