# 💼 HR Management System (MERN Stack)

An end-to-end Human Resource Management System developed using the MERN stack (MongoDB, Express.js, React.js, Node.js). The system simplifies HR operations like employee management, attendance tracking, leave handling, and payroll management — all in one place.

---

## 🚀 Features

- 🔐 Role-Based Authentication (Admin, HR, Employee)
- 👤 Employee Management (Add, Update, Delete, View)
- 🔎 Advanced Employee Search and Filter by name, email, department, and position
- 📤 Export Employee Data to CSV
- 🕒 Attendance Tracking with In/Out Timings
- 📅 Leave Management System
- 🗓 Team leave overlap alerts, daily leave calendar and iCalendar export
- 💰 Payroll Generation and Salary Slips
- 📊 HR Dashboard with Analytics and Reports
- 🤝 Skill-Based Job Matching for open roles
- 🧠 AI Interview Question Generator for HR hiring workflows
- 📋 AI Onboarding Checklist Creator for new hires
- 📈 HR Analytics Overview with attendance, performance, and skill gap insights
- 📧 Email Notifications for Leave and Payroll Actions
- 📁 Document Upload (Resume, Offer Letters, etc.)
- 🧾 Expense Reimbursement Requests and Approval Tracking
- 🎯 Performance Reviews with Goal Setting and Feedback
- 📚 Training & Development Tracking for employee skills
- 🗓 Shift Scheduling, Roster Management, and Work Pattern Support
- 📢 Company Announcements and HR News Feed
- 📂 Policy & Document Acknowledgement Workflow
- 🔍 Candidate Pipeline Tracking with Application Status
- 🧠 AI Resume Screening and Interview Question Suggestions
- 🌐 Employee Self-Service Portal for leave, documents, and profile updates
- 🔒 Audit Trail for HR actions and change history

---

### Review overlapping leave

In **Dashboard → Leaves → Pending**, select **Only show team overlaps** to find requests that share at least one day with approved leave in the same department. Expand the overlap count to see colleagues and shared dates. Select a colleague to open the calendar on the first shared day. Alerts are advisory and do not block approval.

The check includes both start and end dates and excludes requests with the same employee email. Older records that retained only the first date are treated as single-day requests. Run `node --test Backend/test/leaveDates.test.js` from the repository root to check date handling and overlap detection.

### Export approved leave

In **Dashboard → Leaves**, choose **Approved**. Use **Search** to narrow the list by employee or department. Set **From** or **Through** to include requests that overlap that period, or leave both blank to include all matching dates. Select **Export calendar (.ics)** and import the downloaded file into your calendar.

Each event includes the employee's name and full leave dates. Reasons, emails, documents and review comments stay out of the file. Requests with unreadable dates are counted and skipped. The file is a snapshot, so later approval changes do not sync automatically.

Run `node --test Backend/test/leaveDates.test.js Frontend/test/leaveCalendar.test.js` from the repository root to check leave dates and calendar export.

## Code category examples

The [standalone leave register](category-examples/README.md) includes runnable examples of testing, DevOps, database access, observability, security and performance. It uses fictional data and has its own dependencies.

## 🛠 Tech Stack

| Layer      | Technology              |
|------------|--------------------------|
| Frontend   | React.js, Redux, TailwindCSS/Bootstrap |
| Backend    | Node.js, Express.js      |
| Database   | MongoDB (Mongoose)       |
| Authentication | JWT (JSON Web Tokens) |
| Deployment | Vercel (Frontend) + Render/Heroku (Backend) |

---

## 📂 Project Structure
```
hr-management-system/
│
├── backend/                # Express.js REST API
│   ├── models/             # Mongoose Schemas
│   ├── routes/             # Route definitions
│   ├── controllers/        # Business logic
│   └── middleware/         # Auth & Error handlers
│
├── frontend/               # React.js Frontend
│   ├── components/         # UI Components
│   ├── pages/              # Page Views
│   └── redux/              # State Management
│
├── .env                    # Environment Variables
├── package.json
└── README.md
```

---

## ⚙️ Installation & Setup

### 1️⃣ Clone the Repository

```bash
git clone https://github.com/YourUsername/hr-management-system.git
cd hr-management-system
```

### 2️⃣ Backend Setup

```bash
cd backend
npm install
npm start
```

### 3️⃣ Frontend Setup

```bash
cd frontend
npm install
npm start
```

### 4️⃣ Environment Variables

Create \`.env\` files in both \`frontend/\` and \`backend/\` directories:

#### 🔐 Backend \`.env\`

```
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
```

#### 🌐 Frontend \`.env\`

```
REACT_APP_API_URL=http://localhost:5000/api
```

---

## 🔗 API Endpoints (Sample)

| Method | Endpoint                  | Description              |
|--------|---------------------------|--------------------------|
| POST   | /api/auth/login           | User Login               |
| POST   | /api/employees            | Add New Employee         |
| GET    | /api/employees            | List All Employees       |
| PUT    | /api/employees/:id        | Update Employee          |
| DELETE | /api/employees/:id        | Delete Employee          |
| POST   | /api/attendance/mark      | Mark Attendance          |
| POST   | /api/leave/apply          | Apply for Leave          |
| GET    | /api/payroll/generate     | Generate Payroll         |

---

## ✨ Future Enhancements

- 📱 Mobile App Integration (React Native)
- 🧠 AI-based Leave/Resignation Prediction
- 👁️‍🗨️ Face Recognition for Attendance
- 📈 Performance Tracking and Appraisals
- 🔗 Integration with Slack/Teams

---

## 📸 Demo

_Demo video or screenshots will be added soon._

---

## 🤝 Contributor

- **Deepanshu Sehgal**  
  [GitHub](https://github.com/Deepanshu-Sehgal) | [LinkedIn](https://linkedin.com/in/your-profile)

---

## 📩 Contact

If you have any feedback or questions, feel free to reach out:  
📧 **deepanshu20@s.amity.edu**

---

## 📄 License

This project is licensed under the **MIT License**.
