const Joi = require('joi');
const { isLeaveDate } = require('../utils/leaveDates');

const leaveDate = Joi.string().required().custom((value, helpers) =>
  isLeaveDate(value) ? value : helpers.error('any.invalid')
);

exports.leaveSchema = Joi.object({
  name: Joi.string().trim().required(),
  email: Joi.string().trim().email().required(),
  department: Joi.string().trim().required(),
  leavedate1: leaveDate,
  leavedate2: leaveDate.custom((end, helpers) =>
    end < helpers.state.ancestors[0].leavedate1 ? helpers.error('date.min') : end
  ).messages({ 'date.min': 'End date cannot be before start date' }),
  reason: Joi.string().trim().required(),
});

exports.leaveUpdateSchema = Joi.object({
  status: Joi.string().valid('Pending', 'Approved', 'Rejected').optional(),
  reviewComment: Joi.string().trim().optional(),
  reason: Joi.string().trim().optional(),
}).min(1);
