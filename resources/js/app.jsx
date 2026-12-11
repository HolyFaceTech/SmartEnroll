import "./bootstrap";
import "../css/app.scss";
import { createRoot } from "react-dom/client";
import React, { Component, Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Loading from "./utils/Loading";
import { getAuthSession, getDashboardPathByRole } from "./utils/authSession";

// Layouts
const PublicLayout = lazy(() => import("./layouts/PublicLayout"));
const AuthLayout = lazy(() => import("./layouts/AuthLayout"));
const AdminLayout = lazy(() => import("./layouts/AdminLayout"));
const HeadLayout = lazy(() => import("./layouts/HeadLayout"));
const StaffLayout = lazy(() => import("./layouts/StaffLayout"));

// Help Pages (Role-Dedicated & Auth)
const AuthHelp = lazy(() => import("./pages/auth/Help"));
const AdminHelp = lazy(() => import("./pages/admin/Help"));
const HeadHelp = lazy(() => import("./pages/head/Help"));
const StaffHelp = lazy(() => import("./pages/staff/Help"));

// Public
const Home = lazy(() => import("./pages/public/Home"));
const Maintenance = lazy(() => import("./pages/public/Maintenance"));

// Authentications
const Login = lazy(() => import("./pages/auth/Login"));
const Verify = lazy(() => import("./pages/auth/Verify"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));

// Admin
const Status = lazy(() => import("./pages/admin/Status"));
const Backup = lazy(() => import("./pages/admin/Backup"));

// Head
const Settings = lazy(() => import("./pages/head/Setting"));

// Admin & Head
const AdminHeadUsers = lazy(() => import("./pages/admin_head/Users"));

// Head & Staff
const HeadStaffStrands = lazy(() => import("./pages/head_staff/Strands"));
const HeadStaffSections = lazy(() => import("./pages/head_staff/Sections"));
const HeadStaffSubjects = lazy(() => import("./pages/head_staff/Subjects"));
const HeadStaffStudents = lazy(() => import("./pages/head_staff/Students"));
const HeadStaffRequests = lazy(() => import("./pages/head_staff/Requests"));

// All Users
const AllUsersKeeps = lazy(() => import("./pages/all_users/Keeps"));
const AllUsersRecycleBin = lazy(() => import("./pages/all_users/RecycleBin"));
const AllUsersActivityLog = lazy(() => import("./pages/all_users/ActivityLog"));
const AllUsersReports = lazy(() => import("./pages/all_users/Reports"));
const AllUsersDashboard = lazy(() => import("./pages/all_users/Dashboard"));

// Guest Route Guard (Auto-login)
const GuestRoute = ({ children }) => {
    const session = getAuthSession();

    if (session?.token && session?.user?.role) {
        const dashboardPath = getDashboardPathByRole(session.user.role);
        if (dashboardPath !== "/login") {
            return <Navigate to={dashboardPath} replace />;
        }
    }

    return children;
};

// Role-Based Route Guard
const ProtectedRoute = ({ allowedRoles, children }) => {
    const session = getAuthSession();

    if (!session?.token || !session?.user) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(session.user.role)) {
        return (
            <Navigate to={getDashboardPathByRole(session.user.role)} replace />
        );
    }

    return children;
};

// Error Boundary for Lazy Chunk Load Failures
class RouteErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    render() {
        if (this.state.hasError) {
            return (
                <div
                    className="d-flex flex-column align-items-center justify-content-center vh-100 p-4 font-monospace"
                    style={{ backgroundColor: "var(--color-bg)" }}
                >
                    <div
                        className="card-retro p-5 text-center bg-white"
                        style={{ maxWidth: "480px" }}
                    >
                        <i
                            className="bi bi-exclamation-triangle-fill text-danger display-3 mb-3 d-block"
                            style={{ textShadow: "2px 2px 0 #000" }}
                        ></i>
                        <h4 className="fw-bold text-dark mb-2">
                            SOMETHING WENT WRONG
                        </h4>
                        <p className="small text-muted mb-4">
                            A newer version of SmartEnroll may be available or a
                            network interruption occurred while loading this
                            page.
                        </p>
                        <button
                            className="btn btn-retro btn-press-retro px-4 py-2 fw-bold"
                            onClick={() => window.location.reload()}
                        >
                            <i className="bi bi-arrow-clockwise me-2"></i>
                            RELOAD PAGE
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

// Placeholder Component
const Placeholder = ({ title }) => (
    <div className="container-fluid p-4 fade-in font-monospace">
        <h2 className="fw-bold text-dark mb-3">{title}</h2>
        <div
            className="card shadow-sm"
            style={{ backgroundColor: "#FFE2AF", border: "2px solid black" }}
        >
            <div className="card-body text-center py-5">
                <i
                    className="bi bi-cone-striped fs-1 text-warning mb-3"
                    style={{ textShadow: "2px 2px 0 #000" }}
                ></i>
                <h4 className="text-muted">Work in Progress</h4>
                <p>
                    This module (<strong>{title}</strong>) is currently under
                    development.
                </p>
            </div>
        </div>
    </div>
);

// Fallback Loader while downloading Lazy Components
const PageLoader = () => (
    <Loading show={true} message="LOADING SMARTENROLL PAGE..." />
);

function App() {
    return (
        <BrowserRouter>
            <RouteErrorBoundary>
                <Suspense fallback={<PageLoader />}>
                    <Routes>
                        {/* Standalone Maintenance Route */}
                        <Route path="/maintenance" element={<Maintenance />} />
                        <Route path="/auth-help" element={<AuthHelp />} />
                        <Route
                            path="/admin/help"
                            element={
                                <ProtectedRoute allowedRoles={["admin"]}>
                                    <AdminHelp />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/head/help"
                            element={
                                <ProtectedRoute allowedRoles={["head"]}>
                                    <HeadHelp />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/staff/help"
                            element={
                                <ProtectedRoute allowedRoles={["staff"]}>
                                    <StaffHelp />
                                </ProtectedRoute>
                            }
                        />

                        {/* Public Routes */}
                        <Route element={<PublicLayout />}>
                            <Route path="/" element={<Home />} />
                        </Route>

                        {/* Auth routes */}
                        <Route element={<AuthLayout />}>
                            <Route
                                path="/login"
                                element={
                                    <GuestRoute>
                                        <Login />
                                    </GuestRoute>
                                }
                            />
                            <Route
                                path="/verify-email"
                                element={
                                    <GuestRoute>
                                        <Verify />
                                    </GuestRoute>
                                }
                            />
                            <Route
                                path="/forgot-password"
                                element={
                                    <GuestRoute>
                                        <ForgotPassword />
                                    </GuestRoute>
                                }
                            />
                            <Route
                                path="/password-reset/:token"
                                element={<ResetPassword />}
                            />
                        </Route>

                        {/* Admin routes */}
                        <Route
                            path="/admin"
                            element={
                                <ProtectedRoute allowedRoles={["admin"]}>
                                    <AdminLayout />
                                </ProtectedRoute>
                            }
                        >
                            <Route
                                index
                                element={
                                    <Navigate to="/admin/dashboard" replace />
                                }
                            />
                            <Route
                                path="dashboard"
                                element={
                                    <AllUsersDashboard title="Admin Dashboard" />
                                }
                            />
                            <Route
                                path="users"
                                element={
                                    <AdminHeadUsers title="User Records" />
                                }
                            />
                            <Route
                                path="keeps"
                                element={
                                    <AllUsersKeeps title="Keeps Management" />
                                }
                            />
                            <Route
                                path="reports"
                                element={
                                    <AllUsersReports title="System Reports" />
                                }
                            />
                            <Route
                                path="backup"
                                element={<Backup title="System Backup" />}
                            />
                            <Route
                                path="activity-logs"
                                element={
                                    <AllUsersActivityLog title="Activity Logs" />
                                }
                            />
                            <Route
                                path="system-status"
                                element={<Status title="System Status" />}
                            />
                            <Route
                                path="maintenance"
                                element={
                                    <Navigate
                                        to="/admin/system-status"
                                        replace
                                    />
                                }
                            />
                            <Route
                                path="settings"
                                element={
                                    <Placeholder title="Enrollment Settings" />
                                }
                            />
                            <Route
                                path="recycle-bin"
                                element={
                                    <AllUsersRecycleBin title="Recycle Bin" />
                                }
                            />
                        </Route>

                        {/* Head routes */}
                        <Route
                            path="/head"
                            element={
                                <ProtectedRoute allowedRoles={["head"]}>
                                    <HeadLayout />
                                </ProtectedRoute>
                            }
                        >
                            <Route
                                index
                                element={
                                    <Navigate to="/head/dashboard" replace />
                                }
                            />
                            <Route
                                path="dashboard"
                                element={
                                    <AllUsersDashboard title="Head Dashboard" />
                                }
                            />
                            <Route
                                path="users"
                                element={
                                    <AdminHeadUsers title="User Records" />
                                }
                            />
                            <Route
                                path="students"
                                element={
                                    <HeadStaffStudents title="Student Records" />
                                }
                            />
                            <Route
                                path="keeps"
                                element={
                                    <AllUsersKeeps title="Keeps Management" />
                                }
                            />
                            <Route
                                path="requests"
                                element={
                                    <HeadStaffRequests title="Requests Management" />
                                }
                            />
                            <Route
                                path="strands"
                                element={
                                    <HeadStaffStrands title="Strand Management" />
                                }
                            />
                            <Route
                                path="sections"
                                element={
                                    <HeadStaffSections title="Section Management" />
                                }
                            />
                            <Route
                                path="subjects"
                                element={
                                    <HeadStaffSubjects title="Subject Management" />
                                }
                            />
                            <Route
                                path="reports"
                                element={
                                    <AllUsersReports title="System Reports" />
                                }
                            />
                            <Route
                                path="settings"
                                element={<Settings title="System Settings" />}
                            />
                            <Route
                                path="activity-logs"
                                element={
                                    <AllUsersActivityLog title="Activity Logs" />
                                }
                            />
                            <Route
                                path="recycle-bin"
                                element={
                                    <AllUsersRecycleBin title="Recycle Bin" />
                                }
                            />
                        </Route>

                        {/* Staff Routes */}
                        <Route
                            path="/staff"
                            element={
                                <ProtectedRoute allowedRoles={["staff"]}>
                                    <StaffLayout />
                                </ProtectedRoute>
                            }
                        >
                            <Route
                                index
                                element={
                                    <Navigate to="/staff/dashboard" replace />
                                }
                            />
                            <Route
                                path="dashboard"
                                element={
                                    <AllUsersDashboard title="Staff Dashboard" />
                                }
                            />
                            <Route
                                path="students"
                                element={
                                    <HeadStaffStudents title="Student Records" />
                                }
                            />
                            <Route
                                path="keeps"
                                element={
                                    <AllUsersKeeps title="Keeps Management" />
                                }
                            />
                            <Route
                                path="requests"
                                element={
                                    <HeadStaffRequests title="Requests Management" />
                                }
                            />
                            <Route
                                path="strands"
                                element={
                                    <HeadStaffStrands title="Strands Management" />
                                }
                            />
                            <Route
                                path="sections"
                                element={
                                    <HeadStaffSections title="Section Management" />
                                }
                            />
                            <Route
                                path="subjects"
                                element={
                                    <HeadStaffSubjects title="Subject Management" />
                                }
                            />
                            <Route
                                path="reports"
                                element={
                                    <AllUsersReports title="System Reports" />
                                }
                            />
                            <Route
                                path="activity-logs"
                                element={
                                    <AllUsersActivityLog title="Activity Logs" />
                                }
                            />
                            <Route
                                path="recycle-bin"
                                element={
                                    <AllUsersRecycleBin title="Recycle Bin" />
                                }
                            />
                        </Route>

                        {/* 404 */}
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </Suspense>
            </RouteErrorBoundary>
        </BrowserRouter>
    );
}

if (document.getElementById("app")) {
    createRoot(document.getElementById("app")).render(<App />);
}
