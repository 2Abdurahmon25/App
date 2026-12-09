import "./main.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Accounts/Login.jsx";
import CreateAccount from "./pages/Accounts/CreateAccount.jsx";
import SkipAccount from "./pages/Accounts/SkipAccount.jsx";
import VerifyEmail from "./pages/Accounts/VerifyEmail.jsx";
import ForgotPassword from "./pages/Accounts/ForgotPassword.jsx";
import ResetPassword from "./pages/Accounts/ResetPassword.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import CourseDetail from "./pages/CourseDetail.jsx";
import Learn from "./pages/Learn.jsx";
import RequireAuth from "./routes/RequireAuth.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/create-account" element={<CreateAccount />} />
          <Route path="/skip-account" element={<SkipAccount />} />
          <Route path="/login" element={<Login />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/courses/:courseId" element={<CourseDetail />} />
          <Route
            path="/learn/:courseId"
            element={
              <RequireAuth>
                <Learn />
              </RequireAuth>
            }
          />
          <Route
            path="/learn/:courseId/:lessonId"
            element={
              <RequireAuth>
                <Learn />
              </RequireAuth>
            }
          />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <Dashboard />
              </RequireAuth>
            }
          />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
