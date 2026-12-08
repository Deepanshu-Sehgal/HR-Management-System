import React, { useEffect, useState } from "react";
import { Outlet, Link, useLocation } from "react-router-dom";
import dash from "./Dashboard.module.css";
import LogoutPopup from "../Auth/LogoutPopup"; // Ensure you have this component
import {
  Logo,
  UserAdd,
  UserGroup,
  Signal,
  Shine,
  Logout,
  ChevronDown,
  Mail,
  Notifications,
  Profile,
  Leftmenu,
  Work,
} from "../../assets";

const Dashboard = () => {
  const [isLogoutPopupOpen, setLogoutPopupOpen] = useState(false);
  const location = useLocation();

  const pageTitles = {
    "/dashboard/candidates": "Candidates",
    "/dashboard/pipeline": "Recruitment Pipeline",
    "/dashboard/recruitment-analytics": "Recruitment Analytics",
    "/dashboard/employees": "Employees",
    "/dashboard/attendance": "Attendance",
    "/dashboard/attendance-alerts": "Attendance Alerts",
    "/dashboard/leaves": "Leaves",
    "/dashboard/leave-balances": "Leave Balances",
    "/dashboard/onboarding": "Employee Onboarding",
    "/dashboard/offboarding": "Employee Offboarding",
    "/dashboard/probation": "Probation Tracking",
    "/dashboard/assets": "Asset Tracking",
    "/dashboard/trainings": "Training & Compliance",
    "/dashboard/work-authorizations": "Contracts & Visas",
    "/dashboard/celebrations": "Employee Celebrations",
    "/dashboard/helpdesk": "HR Helpdesk",
    "/dashboard/policy-acknowledgements": "Policy Acknowledgements",
    "/dashboard/review-cycles": "Review Cycles",
    "/dashboard/ai-assistant": "AI Assistant",
    "/dashboard/hr-management": "HR Management",
  };

  const currentPage = pageTitles[location.pathname] || "Candidates";

  useEffect(() => {
    // Prevent body scrolling
    document.body.classList.add("no-scroll");

    return () => {
      document.body.classList.remove("no-scroll");
    };
  }, []);

  const handleLogoutClick = () => {
    setLogoutPopupOpen(true);
  };

  const handleCloseLogoutPopup = () => {
    setLogoutPopupOpen(false);
  };

  const handleConfirmLogout = () => {
    window.location.href = "/login";
  };

  return (
    <div className={dash.dashboardLayout}>
      {/* Sidebar */}
      <div className={dash.sidebar}>
        <div className={dash.logo1}>
          <img src={Logo} alt="Logo" />
        </div>

        <div className={dash.menuSection}>
          <div className={dash.menuHeading}>Recruitment</div>
          <Link
            to="/dashboard/candidates"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/candidates" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/candidates" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={UserAdd}
              alt="Candidates"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/candidates"
                  ? dash.activeIcon
                  : ""
              }`}
            />
            Candidates
          </Link>
          <Link
            to="/dashboard/pipeline"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/pipeline" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/pipeline" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Signal}
              alt="Pipeline"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/pipeline" ? dash.activeIcon : ""
              }`}
            />
            Pipeline
          </Link>
          <Link
            to="/dashboard/recruitment-analytics"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/recruitment-analytics" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/recruitment-analytics" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Signal}
              alt="Analytics"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/recruitment-analytics" ? dash.activeIcon : ""
              }`}
            />
            Analytics
          </Link>
        </div>

        <div className={dash.menuSection}>
          <div className={dash.menuHeading}>Organisation</div>
          <Link
            to="/dashboard/employees"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/employees" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/employees" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={UserGroup}
              alt="Employees"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/employees"
                  ? dash.activeIcon
                  : ""
              }`}
            />
            Employees
          </Link>
          <Link
            to="/dashboard/attendance"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/attendance" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/attendance" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img src={Signal} alt="Attendance" className={dash.icon} />
            Attendance
          </Link>
          <Link
            to="/dashboard/attendance-alerts"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/attendance-alerts" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/attendance-alerts" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Notifications}
              alt="Attendance Alerts"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/attendance-alerts" ? dash.activeIcon : ""
              }`}
            />
            Attendance Alerts
          </Link>
          <Link
            to="/dashboard/leaves"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/leaves" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/leaves" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img src={Shine} alt="Leaves" className={dash.icon} />
            Leaves
          </Link>
          <Link
            to="/dashboard/leave-balances"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/leave-balances" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/leave-balances" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Signal}
              alt="Leave Balances"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/leave-balances" ? dash.activeIcon : ""
              }`}
            />
            Leave Balances
          </Link>
          <Link
            to="/dashboard/onboarding"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/onboarding" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/onboarding" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={UserAdd}
              alt="Onboarding"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/onboarding" ? dash.activeIcon : ""
              }`}
            />
            Onboarding
          </Link>
          <Link
            to="/dashboard/offboarding"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/offboarding" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/offboarding" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Logout}
              alt="Offboarding"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/offboarding" ? dash.activeIcon : ""
              }`}
            />
            Offboarding
          </Link>
          <Link
            to="/dashboard/probation"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/probation" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/probation" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Signal}
              alt="Probation"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/probation" ? dash.activeIcon : ""
              }`}
            />
            Probation
          </Link>
          <Link
            to="/dashboard/assets"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/assets" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/assets" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Work}
              alt="Assets"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/assets" ? dash.activeIcon : ""
              }`}
            />
            Assets
          </Link>
          <Link
            to="/dashboard/trainings"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/trainings" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/trainings" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Shine}
              alt="Training"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/trainings" ? dash.activeIcon : ""
              }`}
            />
            Training
          </Link>
          <Link
            to="/dashboard/work-authorizations"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/work-authorizations" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/work-authorizations" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Mail}
              alt="Contracts & Visas"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/work-authorizations" ? dash.activeIcon : ""
              }`}
            />
            Contracts &amp; Visas
          </Link>
          <Link
            to="/dashboard/celebrations"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/celebrations" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/celebrations" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Notifications}
              alt="Celebrations"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/celebrations" ? dash.activeIcon : ""
              }`}
            />
            Celebrations
          </Link>
          <Link
            to="/dashboard/review-cycles"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/review-cycles" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/review-cycles" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Signal}
              alt="Review Cycles"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/review-cycles" ? dash.activeIcon : ""
              }`}
            />
            Review Cycles
          </Link>
        </div>

        <div className={dash.menuSection}>
          <div className={dash.menuHeading}>HR</div>
          <Link
            to="/dashboard/hr-management"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/hr-management" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/hr-management" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img src={Work} alt="HR Management" className={dash.icon} />
            HR Management
          </Link>
          <Link
            to="/dashboard/policy-acknowledgements"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/policy-acknowledgements" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/policy-acknowledgements" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Work}
              alt="Policies"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/policy-acknowledgements" ? dash.activeIcon : ""
              }`}
            />
            Policies
          </Link>
          <Link
            to="/dashboard/helpdesk"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/helpdesk" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/helpdesk" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img
              src={Mail}
              alt="Helpdesk"
              className={`${dash.icon} ${
                location.pathname === "/dashboard/helpdesk" ? dash.activeIcon : ""
              }`}
            />
            Helpdesk
          </Link>
        </div>

        <div className={dash.menuSection}>
          <div className={dash.menuHeading}>AI</div>
          <Link
            to="/dashboard/ai-assistant"
            className={`${dash.menuItem} ${
              location.pathname === "/dashboard/ai-assistant" ? dash.active : ""
            }`}
          >
            {location.pathname === "/dashboard/ai-assistant" && (
              <img src={Leftmenu} alt="Selected" className={dash.leftBar} />
            )}
            <img src={Notifications} alt="AI" className={dash.icon} />
            AI Assistant
          </Link>
        </div>

        <div className={dash.menuSection}>
          <div className={dash.menuHeading}>Others</div>
          <button
            onClick={handleLogoutClick}
            className={`${dash.menuItem} ${dash.logout}`}
          >
            <img src={Logout} alt="Logout" className={dash.icon} />
            Log Out
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className={dash.main}>
        {/* Header */}
        <div className={dash.headerContainer}>
          <h3>{currentPage}</h3>
          <div className={dash.headerIcons}>
            <img src={Mail} alt="Mail" className={dash.icon} />
            <img
              src={Notifications}
              alt="Notifications"
              className={dash.icon}
            />
            <div className={dash.profile}>
              <img src={Profile} alt="Profile" className={dash.profileIcon} />
              <img src={ChevronDown} alt="Dropdown" className={dash.icon} />
              <div className={dash.dropdown}>
                <a href="" className={dash.logoutLink}>
                  Change password
                </a>
                <a href="" className={dash.logoutLink}>
                  Edit Profile
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Content from Outlet */}
        <div className={dash.content}>
          <Outlet />
        </div>
      </div>

      {/* Logout Popup */}
      <LogoutPopup
        isOpen={isLogoutPopupOpen}
        onClose={handleCloseLogoutPopup}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
};

export default Dashboard;
