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
const NotFound = lazy(() => import("./pages/public/NotFound"));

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

// Error Boundary for Lazy Chunk Load Failures & Unexpected Crashes
class RouteErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    getSafeHomeTarget() {
        try {
            const session = getAuthSession();
            if (session?.token && session?.user?.role) {
                const dashboardPath = getDashboardPathByRole(session.user.role);
                if (dashboardPath && dashboardPath !== "/login") {
                    return {
                        href: dashboardPath,
                        label: "Return to Dashboard",
                    };
                }
            }
        } catch {}
        return { href: "/", label: "Return to Home" };
    }

    render() {
        if (this.state.hasError) {
            const homeTarget = this.getSafeHomeTarget();

            return (
                <div
                    className="d-flex flex-column align-items-center justify-content-center min-vh-100 p-4 font-monospace"
                    style={{
                        backgroundColor: "var(--color-bg)",
                        backgroundImage: `
                            linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px),
                            linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px)
                        `,
                        backgroundSize: "20px 20px",
                    }}
                >
                    <div
                        className="card-retro bg-white w-100 fade-in overflow-hidden"
                        style={{
                            maxWidth: "540px",
                            border: "3px solid #000",
                        }}
                    >
                        <div
                            className="px-4 py-3 d-flex justify-content-between align-items-center flex-wrap gap-2"
                            style={{
                                backgroundColor: "var(--color-danger)",
                                borderBottom: "3px solid #000",
                            }}
                        >
                            <div className="d-flex align-items-center gap-2">
                                <div
                                    className="bg-white p-1 border border-2 border-dark rounded-circle d-flex align-items-center justify-content-center"
                                    style={{
                                        width: "38px",
                                        height: "38px",
                                        boxShadow: "2px 2px 0 #000",
                                    }}
                                >
                                    <img
                                        src="/images/logo.png"
                                        alt="SmartEnroll Logo"
                                        style={{
                                            width: "100%",
                                            height: "auto",
                                        }}
                                    />
                                </div>
                                <span
                                    className="fw-900 text-uppercase lh-1 font-monospace mb-0 text-white font-monospace"
                                    style={{
                                        fontSize: "1.60rem",
                                        letterSpacing: "1px",
                                        textShadow: "2px 2px 0 #000",
                                    }}
                                >
                                    SMARTENROLL
                                </span>
                            </div>

                            <span className="badge bg-dark text-warning border border-dark rounded-0 px-2 py-1 d-inline-flex align-items-center gap-2 btn-action-retro">
                                <span
                                    className="bg-danger rounded-circle d-inline-block blink-animation"
                                    style={{ width: "8px", height: "8px" }}
                                ></span>
                                SYSTEM RECOVERY
                            </span>
                        </div>

                        <div className="p-4 p-md-5">
                            <div className="d-flex align-items-center gap-3 mb-3">
                                <div
                                    className="d-flex align-items-center justify-content-center border border-2 border-dark text-dark flex-shrink-0"
                                    style={{
                                        width: "52px",
                                        height: "52px",
                                        backgroundColor: "#F4D03F",
                                        boxShadow: "3px 3px 0 #000",
                                        borderRadius: "8px",
                                    }}
                                >
                                    <i className="bi bi-exclamation-triangle-fill fs-3"></i>
                                </div>
                                <div>
                                    <h4 className="fw-bold text-dark text-uppercase mb-0">
                                        SOMETHING WENT WRONG
                                    </h4>
                                    <small className="text-muted">
                                        Page display was interrupted
                                    </small>
                                </div>
                            </div>

                            <p className="small text-muted mb-3">
                                SmartEnroll ran into an unexpected issue while
                                loading this screen. Your saved data is safe.
                            </p>

                            <div
                                className="p-3 mb-4 border border-2 border-dark small"
                                style={{
                                    backgroundColor: "#fffdf7",
                                    borderRadius: "6px",
                                }}
                            >
                                <div className="fw-bold text-dark text-uppercase mb-2">
                                    <i className="bi bi-info-circle-fill text-retro-primary me-2"></i>
                                    POSSIBLE CAUSES:
                                </div>
                                <ul className="mb-0 ps-3 text-muted">
                                    <li className="mb-1">
                                        A temporary internet or network
                                        interruption occurred.
                                    </li>
                                    <li>
                                        A newer version of SmartEnroll was just
                                        released—reloading will fetch the latest
                                        files.
                                    </li>
                                </ul>
                            </div>

                            <button
                                type="button"
                                className="btn btn-retro btn-press-retro border-2 border-dark fw-bold w-100 py-3"
                                onClick={() => window.location.reload()}
                            >
                                <i className="bi bi-arrow-clockwise me-2"></i>
                                RELOAD PAGE
                            </button>
                        </div>

                        <div
                            className="px-4 py-3 d-flex justify-content-between align-items-center flex-wrap gap-2 small"
                            style={{
                                backgroundColor: "#fcfbf4",
                                borderTop: "2px solid #000",
                            }}
                        >
                            <a
                                href={homeTarget.href}
                                className="fw-bold text-decoration-none text-retro-primary"
                            >
                                &larr; {homeTarget.label}
                            </a>
                            <span className="text-muted">
                                &copy; {new Date().getFullYear()} SmartEnroll.v2
                                System
                            </span>
                        </div>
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
                        <Route path="*" element={<NotFound />} />
                    </Routes>
                </Suspense>
            </RouteErrorBoundary>
        </BrowserRouter>
    );
}

if (document.getElementById("app")) {
    createRoot(document.getElementById("app")).render(<App />);
}
