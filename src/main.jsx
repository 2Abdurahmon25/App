import "./main.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { PreferencesProvider } from "./context/PreferencesContext.jsx";
import Home from "./pages/Home.jsx";
import AuthLayout from "./pages/Accounts/AuthLayout.jsx";
import Login from "./pages/Accounts/Login.jsx";
import CreateAccount from "./pages/Accounts/CreateAccount.jsx";
import SkipAccount from "./pages/Accounts/SkipAccount.jsx";
import VerifyEmail from "./pages/Accounts/VerifyEmail.jsx";
import ForgotPassword from "./pages/Accounts/ForgotPassword.jsx";
import ResetPassword from "./pages/Accounts/ResetPassword.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import CourseDetail from "./pages/CourseDetail.jsx";
import RequireAuth from "./routes/RequireAuth.jsx";
import CourseCatalog from "./components/CourseCatalog.jsx";
import CourseManagement from "./pages/CourseManagement.jsx";
import RoleDashboard from "./pages/RoleDashboard.jsx";
import TeacherDashboard from "./pages/Teacher/TeacherDashboard.jsx";
import TeacherStudents from "./pages/Teacher/TeacherStudents.jsx";
import TeacherAnalytics from "./pages/Teacher/TeacherAnalytics.jsx";
import AdminWorkspace from "./pages/AdminWorkspace.jsx";
import LearningWorkspace from "./pages/LearningWorkspace.jsx";
import TeacherLearningTools from "./pages/TeacherLearningTools.jsx";
import AccountSettings from "./pages/AccountSettings.jsx";
import NotFound from "./pages/NotFound.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <PreferencesProvider>
          <Routes>
          <Route path="/" element={<Home />} />
          <Route element={<AuthLayout />}>
            <Route path="/create-account" element={<CreateAccount />} />
            <Route path="/skip-account" element={<SkipAccount />} />
            <Route path="/login" element={<Login />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          </Route>
          <Route path="/courses" element={<CourseCatalog showNavbar />} />
          <Route path="/courses/:courseId" element={<CourseDetail />} />
          <Route path="/courses/:courseId/lessons/:lessonId" element={<LearningWorkspace />} />
          <Route path="/courses/:courseId/lessons/:lessonId/quizzes/:quizId" element={<LearningWorkspace />} />
          <Route path="/courses/:courseId/quizzes/:quizId" element={<LearningWorkspace />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <RoleDashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/settings"
            element={
              <RequireAuth>
                <AccountSettings />
              </RequireAuth>
            }
          />
          <Route
            path="/student/dashboard"
            element={
              <RequireAuth roles={["student"]}>
                <Dashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/teacher/dashboard"
            element={
              <RequireAuth roles={["teacher", "admin"]}>
                <TeacherDashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <RequireAuth roles={["admin"]}>
                <AdminWorkspace />
              </RequireAuth>
            }
          />
          <Route
            path="/teacher/students"
            element={
              <RequireAuth roles={["teacher", "admin"]}>
                <TeacherStudents />
              </RequireAuth>
            }
          />
          <Route
            path="/teacher/students/:studentId"
            element={
              <RequireAuth roles={["teacher", "admin"]}>
                <TeacherStudents />
              </RequireAuth>
            }
          />
          <Route
            path="/teacher/analytics"
            element={
              <RequireAuth roles={["teacher", "admin"]}>
                <TeacherAnalytics />
              </RequireAuth>
            }
          />
          <Route
            path="/teacher/learning-tools"
            element={
              <RequireAuth roles={["teacher","admin"]}>
                <TeacherLearningTools />
              </RequireAuth>
            }
          />
          <Route
            path="/manage/courses"
            element={
              <RequireAuth roles={["teacher", "admin"]}>
                <CourseManagement />
              </RequireAuth>
            }
          />
          <Route path="*" element={<NotFound />} />
          </Routes>
        </PreferencesProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
