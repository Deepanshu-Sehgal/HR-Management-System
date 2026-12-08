import { configureStore } from "@reduxjs/toolkit";
import employeIdRed from "./Slices/EmployeeSlice";
import candidate from "./Slices/CandidateSlice";
import leaveid from "./Slices/LeaveSlice";
import department from "./Slices/DepartmentSlice";
import performance from "./Slices/PerformanceSlice";
import payroll from "./Slices/PayrollSlice";
import skill from "./Slices/SkillSlice";
import jobOpening from "./Slices/JobOpeningSlice";
import jobApplication from "./Slices/JobApplicationSlice";
import announcement from "./Slices/AnnouncementSlice";
import document from "./Slices/DocumentSlice";
import attendanceAnalytics from "./Slices/AttendanceAnalyticsSlice";
import report from "./Slices/ReportSlice";
import page from "./Slices/PageSlice";
import pipeline from "./Slices/PipelineSlice";
import interview from "./Slices/InterviewSlice";
import onboarding from "./Slices/OnboardingSlice";
import offboarding from "./Slices/OffboardingSlice";
import probation from "./Slices/ProbationSlice";
import asset from "./Slices/AssetSlice";
import attendanceAlert from "./Slices/AttendanceAlertSlice";
import training from "./Slices/TrainingSlice";
import workAuth from "./Slices/WorkAuthorizationSlice";
import policyAck from "./Slices/PolicyAckSlice";
import reviewCycle from "./Slices/ReviewCycleSlice";
import ticket from "./Slices/TicketSlice";
import offer from "./Slices/OfferSlice";
import recruitmentAnalytics from "./Slices/RecruitmentAnalyticsSlice";
import celebrations from "./Slices/CelebrationSlice";
import leaveBalance from "./Slices/LeaveBalanceSlice";
import { CandidateApi } from "./Services/CandidateApi";
import { setupListeners } from "@reduxjs/toolkit/query";
import { EmployeeApi } from "./Services/EmployeeApi";
import { LeaveApi } from "./Services/LeaveApi";

export const store = configureStore({
  reducer: {
    candidate: candidate,
    employeeId: employeIdRed,
    leave: leaveid,
    department: department,
    performance: performance,
    payroll: payroll,
    skill: skill,
    jobOpening: jobOpening,
    jobApplication: jobApplication,
    announcement: announcement,
    document: document,
    attendanceAnalytics: attendanceAnalytics,
    report: report,
    page: page,
    pipeline: pipeline,
    interview: interview,
    onboarding: onboarding,
    offboarding: offboarding,
    probation: probation,
    asset: asset,
    attendanceAlert: attendanceAlert,
    training: training,
    workAuth: workAuth,
    policyAck: policyAck,
    reviewCycle: reviewCycle,
    ticket: ticket,
    offer: offer,
    recruitmentAnalytics: recruitmentAnalytics,
    celebrations: celebrations,
    leaveBalance: leaveBalance,
    [CandidateApi.reducerPath]: CandidateApi.reducer,
    [EmployeeApi.reducerPath]: EmployeeApi.reducer,
    [LeaveApi.reducerPath]: LeaveApi.reducer,
  },

  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      .concat(CandidateApi.middleware)
      .concat(EmployeeApi.middleware)
      .concat(LeaveApi.middleware),
});

setupListeners(store.dispatch);
