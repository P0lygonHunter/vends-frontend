import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { applyPwaManifest } from './utils/pwa'
import { getPwaEntry } from './utils/pwaEntry'
import PlanGuard from './components/PlanGuard'
import SubscriptionLockModal from './components/SubscriptionLockModal'

// Auth Pages
import Login from './pages/Login'
import ForgotPassword from './pages/ForgotPassword'
import PwaOpen from './pages/PwaOpen'
import Register from './pages/Register'
import LegalPage from './pages/LegalPage'
import LandingPage from './pages/landing/LandingPage'

// Main Application Pages
import Dashboard from './pages/Dashboard'
import AIActions from './pages/AIActions'
import Students from './pages/Students'
import Teachers from './pages/Teachers'
import Attendance from './pages/Attendance'
import Subscription from './pages/Subscription'
import Settings from './pages/Settings'
import AcademicYears from './pages/AcademicYears'
import Classes from './pages/Classes'
import ClassDetail from './pages/ClassDetail'
import StudentDetail from './pages/StudentDetail'
import Subjects from './pages/Subjects'
import ExamsResults from './pages/ExamsResults'
import Assignments from './pages/Assignments'
import Fees from './pages/Fees'
import Timetable from './pages/Timetable'
import Reports from './pages/Reports'
import Documents from './pages/Documents'
import Storage from './pages/Storage'
import FinancialManagement from './pages/FinancialManagement'
import Employees from './pages/Employees'
import Payroll from './pages/Payroll'
import ExpenseManagement from './pages/ExpenseManagement'
import BalanceSheet from './pages/BalanceSheet'
import TrialBalance from './pages/TrialBalance'
import ProfitLoss from './pages/ProfitLoss'
import ChartOfAccounts from './pages/ChartOfAccounts'

// Management Pages
import CEOLogin from './pages/CEOLogin'
import CEODashboard from './pages/CEODashboard'
import CEOApp from './pages/CEOApp'

// SE Community — Parent & Teacher Portal
import CommunityLogin from './pages/CommunityLogin'
import CommunityRegisterChoice from './pages/CommunityRegisterChoice'
import ParentRegister from './pages/ParentRegister'
import ParentDashboard from './pages/ParentDashboard'
import TeacherRegister from './pages/TeacherRegister'
import TeacherDashboard from './pages/TeacherDashboard'
import CommunicationCenter from './pages/CommunicationCenter'
import AdminVCommunity from './pages/AdminVCommunity'

// Tools & Generators
import TestGenerator from './pages/TestGenerator'
import DateSheetGenerator from './pages/DateSheetGenerator'
import ResultCardGenerator from './pages/ResultCardGenerator'

const SchoolRoute = () => localStorage.getItem('authToken') ? <SubscriptionLockModal><PlanGuard><Outlet /></PlanGuard></SubscriptionLockModal> : <Navigate to="/login" replace />
const CeoRoute = () => localStorage.getItem('ceoAuthToken') ? <Outlet /> : <Navigate to="/ceo/login" replace />
const ParentRoute = () => localStorage.getItem('parentAuthToken')
  ? <Outlet />
  : <Navigate to={localStorage.getItem('parentSchoolId') || localStorage.getItem('lastCommunitySchoolId') || localStorage.getItem('seCommunitySchoolId') ? `/community/${localStorage.getItem('parentSchoolId') || localStorage.getItem('lastCommunitySchoolId') || localStorage.getItem('seCommunitySchoolId')}/login?role=parent` : '/open'} replace />
const TeacherRoute = () => localStorage.getItem('teacherAuthToken')
  ? <Outlet />
  : <Navigate to={localStorage.getItem('teacherSchoolId') || localStorage.getItem('lastCommunitySchoolId') || localStorage.getItem('seCommunitySchoolId') ? `/community/${localStorage.getItem('teacherSchoolId') || localStorage.getItem('lastCommunitySchoolId') || localStorage.getItem('seCommunitySchoolId')}/login?role=teacher` : '/open'} replace />

function App() {
  useEffect(() => {
    const entry = getPwaEntry()
    const role = entry?.role || ''
    const schoolId =
      entry?.schoolId ||
      localStorage.getItem('schoolId') ||
      localStorage.getItem('parentSchoolId') ||
      localStorage.getItem('teacherSchoolId') ||
      localStorage.getItem('lastCommunitySchoolId') ||
      ''
    applyPwaManifest(schoolId || '', role || (localStorage.getItem('authToken') ? 'admin' : ''))
  }, [])
  return (
    <BrowserRouter>
      <Routes>

        {/* Auth Routes */}
        <Route path="/open" element={<PwaOpen />} />
        {/* Marketing landing (public). School auth is /login */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/register" element={<Register />} />
        <Route path="/about" element={<LegalPage />} />
        <Route path="/privacy" element={<LegalPage />} />
        <Route path="/terms" element={<LegalPage />} />
        <Route path="/refund" element={<LegalPage />} />
        <Route path="/contact" element={<LegalPage />} />

        <Route element={<SchoolRoute />}>
        {/* Main Application Pages */}
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/ai-actions" element={<AIActions />} />
        <Route path="/students" element={<Students />} />
        <Route path="/teachers" element={<Teachers />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/subscription" element={<Subscription />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/academic-years" element={<AcademicYears />} />
        <Route path="/classes" element={<Classes />} />
        <Route path="/classes/:id" element={<ClassDetail />} />
        <Route path="/students/:id" element={<StudentDetail />} />
        <Route path="/subjects" element={<Subjects />} />
        <Route path="/exams-results" element={<ExamsResults />} />
        <Route path="/assignments" element={<Assignments />} />
        <Route path="/fees" element={<Fees />} />
        <Route path="/timetable" element={<Timetable />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/documents" element={<Documents />} />
        <Route path="/storage" element={<Storage />} />
        <Route path="/financial-management" element={<FinancialManagement />} />
        <Route path="/employees" element={<Employees />} />
        <Route path="/payroll" element={<Payroll />} />
        <Route path="/expenses" element={<ExpenseManagement />} />
        <Route path="/balance-sheet" element={<BalanceSheet />} />
        <Route path="/trial-balance" element={<TrialBalance />} />
        <Route path="/profit-loss" element={<ProfitLoss />} />
        <Route path="/chart-of-accounts" element={<ChartOfAccounts />} />
        <Route path="/communication-center" element={<CommunicationCenter />} />
        <Route path="/admin/v-community" element={<AdminVCommunity />} />

        {/* Tools & Generators */}
        <Route path="/test-generator" element={<TestGenerator />} />
        <Route path="/date-sheet-generator" element={<DateSheetGenerator />} />
        <Route path="/result-generator" element={<ResultCardGenerator />} />
        </Route>

        {/* Management Routes */}
        <Route path="/ceo/login" element={<CEOLogin />} />
        <Route element={<CeoRoute />}>
        <Route path="/ceo/dashboard" element={<CEODashboard />} />
        <Route path="/ceo/app" element={<CEOApp />} />
        </Route>

        {/* SE Community — Parent & Teacher Portal */}
        <Route path="/community/:schoolId/login" element={<CommunityLogin />} />
        <Route path="/community/:schoolId/register" element={<CommunityRegisterChoice />} />
        <Route path="/community/:schoolId/register/parent" element={<ParentRegister />} />
        <Route path="/community/:schoolId/register/teacher" element={<TeacherRegister />} />
        <Route element={<ParentRoute />}>
        <Route path="/parent/dashboard" element={<ParentDashboard />} />
        </Route>
        <Route element={<TeacherRoute />}>
        <Route path="/teacher/dashboard" element={<TeacherDashboard />} />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  )
}

export default App
