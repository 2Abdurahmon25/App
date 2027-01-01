import "./main.css";
import React, { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { PreferencesProvider } from "./context/PreferencesContext.jsx";
import PreferencesContext from "./context/preferencesContext.js";

const Home = lazy(() => import("./pages/Home.jsx"));
const AuthLayout = lazy(() => import("./pages/Accounts/AuthLayout.jsx"));
const Login = lazy(() => import("./pages/Accounts/Login.jsx"));
const CreateAccount = lazy(() => import("./pages/Accounts/CreateAccount.jsx"));
const SkipAccount = lazy(() => import("./pages/Accounts/SkipAccount.jsx"));
const VerifyEmail = lazy(() => import("./pages/Accounts/VerifyEmail.jsx"));
const ForgotPassword = lazy(() => import("./pages/Accounts/ForgotPassword.jsx"));
const ResetPassword = lazy(() => import("./pages/Accounts/ResetPassword.jsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const CourseDetail = lazy(() => import("./pages/CourseDetail.jsx"));
const RequireAuth = lazy(() => import("./routes/RequireAuth.jsx"));
const CourseCatalog = lazy(() => import("./components/CourseCatalog.jsx"));
const CourseManagement = lazy(() => import("./pages/CourseManagement.jsx"));
const RoleDashboard = lazy(() => import("./pages/RoleDashboard.jsx"));
const TeacherDashboard = lazy(() => import("./pages/Teacher/TeacherDashboard.jsx"));
const TeacherStudents = lazy(() => import("./pages/Teacher/TeacherStudents.jsx"));
const TeacherAnalytics = lazy(() => import("./pages/Teacher/TeacherAnalytics.jsx"));
const AdminWorkspace = lazy(() => import("./pages/AdminWorkspace.jsx"));
const LearningWorkspace = lazy(() => import("./pages/LearningWorkspace.jsx"));
const TeacherLearningTools = lazy(() => import("./pages/TeacherLearningTools.jsx"));
const AccountSettings = lazy(() => import("./pages/AccountSettings.jsx"));
const RewardsStore = lazy(() => import("./pages/RewardsStore.jsx"));
const MyQuizzes = lazy(() => import("./pages/MyQuizzes.jsx"));
const StudentAnalytics = lazy(() => import("./pages/StudentAnalytics.jsx"));
const HowSparksWork = lazy(() => import("./pages/HowSparksWork.jsx"));
const About = lazy(() => import("./pages/About.jsx"));
const VerifyCertificate = lazy(() => import("./pages/VerifyCertificate.jsx"));
const QuickJumpPalette = lazy(() => import("./components/QuickJumpPalette.jsx"));
const Leaderboard = lazy(() => import("./pages/Leaderboard.jsx"));
const NotFound = lazy(() => import("./pages/NotFound.jsx"));
const ErrorPage = lazy(() => import("./pages/ErrorPage.jsx"));

function PageLoading() {
  const preferences = React.useContext(PreferencesContext);
  return (
    <div className="route-loading" role="status">
      {preferences?.t("app.loading") || "Loading page…"}
    </div>
  );
}

class AppErrorBoundary extends React.Component {
  static contextType = PreferencesContext;

  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("Page render failed:", error, info);
  }

  render() {
    if (this.state.hasError) {
      const t = this.context?.t || ((key) => key);
      return (
        <main className="app-error" role="alert">
          <h1>{t("app.errorTitle")}</h1>
          <p>{t("app.errorDescription")}</p>
          <button type="button" onClick={() => window.location.reload()}>
            {t("app.reload")}
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}

function SkipLink() {
  const preferences = React.useContext(PreferencesContext);
  return (
    <a
      className="skip-link"
      href="#main-content"
      onClick={() => {
        const main = document.querySelector("main");
        if (main) {
          main.id = "main-content";
          main.tabIndex = -1;
          window.requestAnimationFrame(() => main.focus());
        }
      }}
    >
      {preferences?.t("app.skipToContent") || "Skip to content"}
    </a>
  );
}

function QuickJumpLoader() {
  const [loaded, setLoaded] = React.useState(false);

  React.useEffect(() => {
    const onKeyDown = (event) => {
      if (
        !loaded &&
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setLoaded(true);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [loaded]);

  return loaded ? <QuickJumpPalette initialOpen /> : null;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PreferencesProvider>
          <SkipLink />
          <AppErrorBoundary>
            <Suspense fallback={<PageLoading />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route element={<AuthLayout />}>
                  <Route path="/create-account" element={<CreateAccount />} />
                  {import.meta.env.DEV && (
                    <Route path="/skip-account" element={<SkipAccount />} />
                  )}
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
                  element={<RequireAuth><RoleDashboard /></RequireAuth>}
                />
                <Route
                  path="/settings"
                  element={<RequireAuth><AccountSettings /></RequireAuth>}
                />
                <Route
                  path="/rewards"
                  element={<RequireAuth><RewardsStore /></RequireAuth>}
                />
                <Route
                  path="/quizzes"
                  element={(
                    <RequireAuth roles={["student"]}>
                      <MyQuizzes />
                    </RequireAuth>
                  )}
                />
                <Route
                  path="/analytics"
                  element={(
                    <RequireAuth roles={["student"]}>
                      <StudentAnalytics />
                    </RequireAuth>
                  )}
                />
                <Route path="/how-sparks-work" element={<HowSparksWork />} />
                <Route path="/about" element={<About />} />
                <Route path="/leaderboard" element={<Leaderboard />} />
                <Route path="/verify/:code" element={<VerifyCertificate />} />
                <Route
                  path="/student/dashboard"
                  element={<RequireAuth roles={["student"]}><Dashboard /></RequireAuth>}
                />
                <Route
                  path="/teacher/dashboard"
                  element={<RequireAuth roles={["teacher", "admin"]}><TeacherDashboard /></RequireAuth>}
                />
                <Route
                  path="/admin/dashboard"
                  element={<RequireAuth roles={["admin"]}><AdminWorkspace /></RequireAuth>}
                />
                <Route
                  path="/teacher/students"
                  element={<RequireAuth roles={["teacher", "admin"]}><TeacherStudents /></RequireAuth>}
                />
                <Route
                  path="/teacher/students/:studentId"
                  element={<RequireAuth roles={["teacher", "admin"]}><TeacherStudents /></RequireAuth>}
                />
                <Route
                  path="/teacher/analytics"
                  element={<RequireAuth roles={["teacher", "admin"]}><TeacherAnalytics /></RequireAuth>}
                />
                <Route
                  path="/teacher/learning-tools"
                  element={<RequireAuth roles={["teacher", "admin"]}><TeacherLearningTools /></RequireAuth>}
                />
                <Route
                  path="/manage/courses"
                  element={<RequireAuth roles={["teacher", "admin"]}><CourseManagement /></RequireAuth>}
                />
                <Route path="/403" element={<ErrorPage status={403} />} />
                <Route path="/500" element={<ErrorPage status={500} />} />
                <Route path="/503" element={<ErrorPage status={503} />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              <QuickJumpLoader />
            </Suspense>
          </AppErrorBoundary>
        </PreferencesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
