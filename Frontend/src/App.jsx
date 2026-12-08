import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Registration from "./Components/Auth/Registration";
import Login from "./Components/Auth/Login";
import Layout from "./Components/Layout/Layout";
import DashBoard from "./Components/DashBoard/Dashboard";
import PrivateRoute from "./Components/Auth/PrivateRoute";
import Candidates from "./Components/Pages/Candidates";
import Employees from "./Components/Pages/Employees";
import Attendance from "./Components/Pages/Attendance";
import Leaves from "./Components/Pages/Leaves";
import Departments from "./Components/Pages/Departments";
import PerformanceReviews from "./Components/Pages/PerformanceReviews";
import Payroll from "./Components/Pages/Payroll";
import Recruitment from "./Components/Pages/Recruitment";
import Pipeline from "./Components/Pages/Pipeline";
import Onboarding from "./Components/Pages/Onboarding";
import Offboarding from "./Components/Pages/Offboarding";
import Probation from "./Components/Pages/Probation";
import Assets from "./Components/Pages/Assets";
import AttendanceAlerts from "./Components/Pages/AttendanceAlerts";
import Trainings from "./Components/Pages/Trainings";
import WorkAuthorizations from "./Components/Pages/WorkAuthorizations";
import PolicyAcknowledgements from "./Components/Pages/PolicyAcknowledgements";
import ReviewCycles from "./Components/Pages/ReviewCycles";
import Celebrations from "./Components/Pages/Celebrations";
import LeaveBalances from "./Components/Pages/LeaveBalances";
import Helpdesk from "./Components/Pages/Helpdesk";
import RecruitmentAnalytics from "./Components/Pages/RecruitmentAnalytics";
import Announcements from "./Components/Pages/Announcements";
import Documents from "./Components/Pages/Documents";
import AttendanceAnalytics from "./Components/Pages/AttendanceAnalytics";
import Reports from "./Components/Pages/Reports";
import Subscription from "./Components/Pages/Subscription";
import AiAssistant from "./Components/Pages/AiAssistant";
import HRManagement from "./Components/Pages/HRManagement";
import Landing from "./Components/Pages/Landing";
import LegalPage from "./Components/Pages/LegalPage";
import ContentPages from "./Components/Pages/ContentPages";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Registration />} />
          <Route path="login" element={<Login />} />
        </Route>

        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <DashBoard />
            </PrivateRoute>
          }
        >
          <Route path="candidates" element={<Candidates />} />
          <Route path="employees" element={<Employees />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="leaves" element={<Leaves />} />
          <Route path="leave-balances" element={<LeaveBalances />} />
          <Route path="departments" element={<Departments />} />
          <Route path="performance" element={<PerformanceReviews />} />
          <Route path="payroll" element={<Payroll />} />
          <Route path="recruitment" element={<Recruitment />} />
          <Route path="pipeline" element={<Pipeline />} />
          <Route path="recruitment-analytics" element={<RecruitmentAnalytics />} />
          <Route path="onboarding" element={<Onboarding />} />
          <Route path="offboarding" element={<Offboarding />} />
          <Route path="probation" element={<Probation />} />
          <Route path="assets" element={<Assets />} />
          <Route path="attendance-alerts" element={<AttendanceAlerts />} />
          <Route path="trainings" element={<Trainings />} />
          <Route path="work-authorizations" element={<WorkAuthorizations />} />
          <Route path="policy-acknowledgements" element={<PolicyAcknowledgements />} />
          <Route path="review-cycles" element={<ReviewCycles />} />
          <Route path="celebrations" element={<Celebrations />} />
          <Route path="helpdesk" element={<Helpdesk />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="documents" element={<Documents />} />
          <Route path="attendance-analytics" element={<AttendanceAnalytics />} />
          <Route path="reports" element={<Reports />} />
          <Route path="subscription" element={<Subscription />} />
          <Route path="ai-assistant" element={<AiAssistant />} />
          <Route path="hr-management" element={<HRManagement />} />
          <Route path="content-pages" element={<ContentPages />} />
        </Route>
        <Route path="landing" element={<Landing />} />
        <Route path="legal/:slug" element={<LegalPage />} />
      </Routes>
    </Router>
  );
}
export default App;
