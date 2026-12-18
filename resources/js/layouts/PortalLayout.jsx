import React, { useState, useEffect, useRef } from "react";
import { Link, Outlet, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import Toast from "../utils/toast";
import Loading from "../utils/Loading";
import { getEcho, disconnectEcho } from "../utils/echo";
import TermsModal from "../components/shared/TermsModal";
import { clearAuthSession, getAuthSession } from "../utils/authSession";

function SidebarToggleIcon({ isOpen, size = 14 }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {isOpen ? (
                <polyline points="8 7 3 12 8 17" />
            ) : (
                <polyline points="3 7 8 12 3 17" />
            )}
            <line x1="11" y1="7" x2="21" y2="7" />
            <line x1="11" y1="12" x2="21" y2="12" />
            <line x1="11" y1="17" x2="21" y2="17" />
        </svg>
    );
}

const ROLE_LABELS = {
    admin: "System Admin",
    administrator: "System Admin",
    "system admin": "System Admin",
    head: "Head Registrar",
    "head registrar": "Head Registrar",
    staff: "Registrar Staff",
    "registrar staff": "Registrar Staff",
};

const formatIndicatorCount = (count) => {
    const num = Number(count) || 0;
    if (num <= 0) return null;
    return num > 99 ? "99+" : String(num);
};

export default function PortalLayout({
    portalTitle = "Portal",
    homePath = "/",
    navLinks = [],
    activityLogPath = "",
    helpPath = "",
    defaultUser = { name: "User", email: "user@test.com", role: "User" },
    checkMaintenance = false,
    activityLogIndicatorKey = "",
}) {
    const navigate = useNavigate();
    const location = useLocation();
    const dropdownRef = useRef(null);

    const [isSidebarOpen, setIsSidebarOpen] = useState(
        () => window.innerWidth >= 992,
    );
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 992);
    const [showTerms, setShowTerms] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [hoveredItem, setHoveredItem] = useState(null);

    const [user, setUser] = useState(defaultUser);

    const [currentPeriod, setCurrentPeriod] = useState({
        school_year: "",
        term: "",
        status: "loading",
    });

    const [indicators, setIndicators] = useState({});

    const fetchIndicators = async () => {
        try {
            const res = await axios.get("/api/sidebar-indicators");
            if (res.data?.indicators) {
                setIndicators(res.data.indicators);
            }
        } catch (error) {
            console.error("Failed to load sidebar indicators:", error);
        }
    };

    useEffect(() => {
        const session = getAuthSession();
        const role = String(session?.user?.role || "").toLowerCase();
        if (!session?.token || !role) return;

        fetchIndicators();

        const channelName =
            role === "admin"
                ? "sidebar.admin"
                : ["head", "staff"].includes(role)
                  ? "sidebar.registrar"
                  : null;

        const echo = getEcho();

        if (echo && channelName) {
            echo.private(channelName).listen(
                ".sidebar.indicators.updated",
                (event) => {
                    if (event?.indicators) {
                        setIndicators(event.indicators);
                    }
                },
            );
        }

        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                fetchIndicators();
            }
        };

        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            document.removeEventListener("visibilitychange", handleVisibility);
            if (echo && channelName) {
                echo.leave(channelName);
            }
        };
    }, []);

    const formatTerm = (term) => {
        if (!term) return "";
        const cleaned = String(term).trim();
        if (!cleaned) return "";
        return /term/i.test(cleaned) ? cleaned : `${cleaned} Term`;
    };

    const getRoleLabel = (role) => {
        const key = String(role || "")
            .trim()
            .toLowerCase();
        return ROLE_LABELS[key] || role || defaultUser.role;
    };

    const fetchSettings = async () => {
        try {
            const token = getAuthSession()?.token;
            const res = await axios.get("/api/settings", {
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            });

            if (res.data && (res.data.school_year || res.data.term)) {
                setCurrentPeriod({
                    school_year: res.data.school_year || "N/A",
                    term: formatTerm(res.data.term),
                    status: "ready",
                });
            } else {
                setCurrentPeriod({
                    school_year: "",
                    term: "",
                    status: "empty",
                });
            }
        } catch (error) {
            console.error("Failed to load settings:", error);
            setCurrentPeriod({
                school_year: "",
                term: "",
                status: "offline",
            });
        }
    };

    useEffect(() => {
        const handleResize = () => {
            const mobileView = window.innerWidth < 992;
            setIsMobile(mobileView);
            if (mobileView) {
                setIsSidebarOpen(false);
            }
        };
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    useEffect(() => {
        if (isMobile) {
            setIsSidebarOpen(false);
        }
        setIsDropdownOpen(false);
    }, [location.pathname, isMobile]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target)
            ) {
                setIsDropdownOpen(false);
            }
        };
        const handleEscape = (event) => {
            if (event.key === "Escape") {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleEscape);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    useEffect(() => {
        const session = getAuthSession();

        if (!session?.token || !session?.user) {
            navigate("/login", { replace: true });
            return;
        }

        const parsedUser = session.user;
        const rawMiddle = parsedUser.middle_name?.trim();
        const middleInitial = rawMiddle
            ? `${rawMiddle.charAt(0).toUpperCase()}.`
            : "";

        const displayName = parsedUser.first_name
            ? [
                  parsedUser.first_name,
                  middleInitial,
                  parsedUser.last_name,
                  parsedUser.suffix,
              ]
                  .filter(Boolean)
                  .join(" ")
            : parsedUser.name || defaultUser.name;

        setUser({
            ...defaultUser,
            ...parsedUser,
            name: displayName,
        });

        fetchSettings();
        const handleSettingsUpdate = () => fetchSettings();
        window.addEventListener("settings-updated", handleSettingsUpdate);

        return () => {
            window.removeEventListener(
                "settings-updated",
                handleSettingsUpdate,
            );
        };
    }, [navigate]);

    useEffect(() => {
        if (!checkMaintenance) return;

        const verifyMaintenance = async () => {
            try {
                const res = await axios.get("/api/public/maintenance-status", {
                    params: { page: 1, per_page: 1, t: Date.now() },
                });
                if (res.data?.is_enabled) {
                    clearAuthSession();
                    window.location.href = "/maintenance";
                }
            } catch {}
        };

        const interval = setInterval(verifyMaintenance, 30000);
        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                verifyMaintenance();
            }
        };

        document.addEventListener("visibilitychange", handleVisibility);
        return () => {
            clearInterval(interval);
            document.removeEventListener("visibilitychange", handleVisibility);
        };
    }, [checkMaintenance]);

    const handleLogout = async () => {
        if (isLoggingOut) return;
        setIsDropdownOpen(false);
        setIsLoggingOut(true);

        try {
            const token = getAuthSession()?.token;
            await axios.post(
                "/api/logout",
                {},
                {
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                },
            );
            Toast.fire({ icon: "success", title: "Logged out successfully" });
        } catch (error) {
            console.error("Logout failed:", error);
        } finally {
            disconnectEcho();
            clearAuthSession();
            setIsLoggingOut(false);
            navigate("/login", { replace: true });
        }
    };

    const isRouteActive = (path) =>
        Boolean(path) &&
        (location.pathname === path ||
            location.pathname.startsWith(`${path}/`));

    const showExpandedSidebar = isMobile ? true : isSidebarOpen;
    const isActivityLogActive = isRouteActive(activityLogPath);
    const isHelpActive = isRouteActive(helpPath);
    const displayRole = getRoleLabel(user.role);
    const activityLogBadge = activityLogIndicatorKey
        ? formatIndicatorCount(indicators[activityLogIndicatorKey])
        : null;

    return (
        <div
            className="d-flex position-relative"
            style={{
                height: "100vh",
                overflow: "hidden",
                backgroundColor: "var(--color-bg)",
            }}
        >
            {isMobile && isSidebarOpen && (
                <div
                    onClick={() => setIsSidebarOpen(false)}
                    style={{
                        position: "fixed",
                        inset: 0,
                        backgroundColor: "rgba(0, 0, 0, 0.5)",
                        zIndex: 1020,
                    }}
                />
            )}

            <aside
                className="d-flex flex-column flex-shrink-0 p-3 sidebar-retro text-white"
                style={{
                    width: isMobile
                        ? "265px"
                        : isSidebarOpen
                          ? "265px"
                          : "86px",
                    transition:
                        "width 0.25s cubic-bezier(0.4, 0, 0.2, 1), transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                    height: "100vh",
                    zIndex: 1030,
                    position: isMobile ? "fixed" : "relative",
                    left: 0,
                    top: 0,
                    transform:
                        isMobile && !isSidebarOpen
                            ? "translateX(-100%)"
                            : "translateX(0)",
                }}
            >
                {(!isMobile || isSidebarOpen) && (
                    <button
                        type="button"
                        onClick={() => setIsSidebarOpen((prev) => !prev)}
                        aria-label="Toggle sidebar"
                        title={
                            isSidebarOpen
                                ? "Collapse sidebar"
                                : "Expand sidebar"
                        }
                        className="btn-press-retro bg-white text-dark border border-2 border-dark rounded-circle d-flex align-items-center justify-content-center p-0"
                        style={{
                            position: "absolute",
                            top: "20px",
                            right: "-14px",
                            width: "28px",
                            height: "28px",
                            boxShadow: "2px 2px 0 #000",
                            zIndex: 1045,
                            cursor: "pointer",
                        }}
                    >
                        <SidebarToggleIcon isOpen={isSidebarOpen} size={14} />
                    </button>
                )}

                <Link
                    to={homePath}
                    className={`d-flex align-items-center mb-1 text-white text-decoration-none ${
                        !showExpandedSidebar ? "justify-content-center" : ""
                    }`}
                    style={{ minHeight: "54px", flexShrink: 0 }}
                >
                    <div
                        className="bg-white p-1 border border-2 border-dark rounded-circle flex-shrink-0 d-flex align-items-center justify-content-center"
                        style={{
                            width: "46px",
                            height: "46px",
                            boxShadow: "2px 2px 0 #000",
                        }}
                    >
                        <img
                            src="/images/logo.png"
                            alt="SmartEnroll Logo"
                            style={{ width: "100%", height: "auto" }}
                        />
                    </div>

                    {showExpandedSidebar && (
                        <div
                            className="ms-3 fade-in overflow-hidden"
                            style={{ whiteSpace: "nowrap", lineHeight: "1.1" }}
                        >
                            <span
                                className="fw-900 d-block text-uppercase font-monospace"
                                style={{
                                    textShadow: "3px 3px 0 #000",
                                    fontSize: "1.35rem",
                                    letterSpacing: "1px",
                                }}
                            >
                                SmartEnroll
                            </span>
                            <span
                                className="d-block fw-bold font-monospace text-uppercase mt-1"
                                style={{
                                    fontSize: "0.72rem",
                                    letterSpacing: "3px",
                                    color: "#F4D03F",
                                    textShadow: "1px 1px 0 #000",
                                }}
                            >
                                {portalTitle}
                            </span>
                        </div>
                    )}
                </Link>

                <hr className="border-dark opacity-100 my-3" />

                <nav
                    aria-label="Main navigation"
                    className="flex-grow-1 mb-auto sidebar-scroll-area py-2"
                    style={{
                        overflowY: "auto",
                        overflowX: "hidden",
                        paddingRight: showExpandedSidebar ? "12px" : "0px",
                        marginRight: showExpandedSidebar ? "0px" : "-14px",
                    }}
                >
                    <ul
                        className={`nav flex-column gap-2 pb-2 ${
                            showExpandedSidebar ? "px-1" : "px-0 ms-1"
                        }`}
                    >
                        {navLinks.map((item) => {
                            const active = isRouteActive(item.path);
                            const badgeLabel = item.indicatorKey
                                ? formatIndicatorCount(
                                      indicators[item.indicatorKey],
                                  )
                                : null;

                            return (
                                <li className="nav-item" key={item.path}>
                                    <Link
                                        to={item.path}
                                        className={`nav-link position-relative d-flex align-items-center mb-0 font-monospace fw-bold ${
                                            showExpandedSidebar
                                                ? "gap-2 px-3 py-2"
                                                : "justify-content-center p-0"
                                        } ${
                                            active
                                                ? "btn-press-retro bg-retro-bg text-dark border border-2 border-dark rounded"
                                                : "nav-link-retro"
                                        }`}
                                        style={{
                                            letterSpacing: "0.5px",
                                            ...(!showExpandedSidebar && {
                                                width: "44px",
                                                height: "44px",
                                            }),
                                        }}
                                        title={
                                            !showExpandedSidebar
                                                ? badgeLabel
                                                    ? `${item.label} (${badgeLabel})`
                                                    : item.label
                                                : undefined
                                        }
                                        aria-current={
                                            active ? "page" : undefined
                                        }
                                    >
                                        <i
                                            className={`bi ${item.icon} fs-5 flex-shrink-0`}
                                        ></i>
                                        {showExpandedSidebar && (
                                            <span className="text-truncate flex-grow-1">
                                                {item.label}
                                            </span>
                                        )}
                                        {badgeLabel && showExpandedSidebar && (
                                            <span className="sidebar-badge-retro flex-shrink-0">
                                                {badgeLabel}
                                            </span>
                                        )}
                                        {badgeLabel && !showExpandedSidebar && (
                                            <span className="sidebar-badge-retro-mini">
                                                {badgeLabel}
                                            </span>
                                        )}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                <hr className="border-dark opacity-100 my-2" />

                <div
                    ref={dropdownRef}
                    className="dropdown position-relative flex-shrink-0"
                >
                    <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setIsDropdownOpen((prev) => !prev)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setIsDropdownOpen((prev) => !prev);
                            }
                        }}
                        aria-expanded={isDropdownOpen}
                        title={!showExpandedSidebar ? user.name : undefined}
                        className={`d-flex align-items-center text-white text-decoration-none rounded position-relative ${
                            showExpandedSidebar
                                ? "p-2 justify-content-between"
                                : "p-1 justify-content-center"
                        }`}
                        style={{
                            cursor: "pointer",
                            border: "2px solid white",
                            backgroundColor: isDropdownOpen
                                ? "rgba(255, 255, 255, 0.1)"
                                : "transparent",
                            transition: "all 0.1s",
                        }}
                    >
                        <div
                            className={`d-flex align-items-center ${
                                showExpandedSidebar ? "overflow-hidden" : ""
                            }`}
                        >
                            <img
                                src={`https://ui-avatars.com/api/?name=${encodeURIComponent(
                                    user.name || "User",
                                )}&background=000000&color=fff&bold=true`}
                                alt={user.name}
                                width={showExpandedSidebar ? 40 : 36}
                                height={showExpandedSidebar ? 40 : 36}
                                className="rounded-circle border border-2 border-white flex-shrink-0"
                            />
                            {showExpandedSidebar && (
                                <div
                                    className="ms-2 fade-in overflow-hidden"
                                    style={{ lineHeight: "1.2" }}
                                >
                                    <strong
                                        className="d-block text-truncate font-monospace"
                                        style={{ maxWidth: "145px" }}
                                    >
                                        {user.name}
                                    </strong>
                                    <small
                                        className="d-block text-truncate text-uppercase text-warning"
                                        style={{
                                            maxWidth: "145px",
                                            fontSize: "0.68rem",
                                            letterSpacing: "0.5px",
                                            fontWeight: "800",
                                            color: "rgba(255, 255, 255, 0.75)",
                                        }}
                                    >
                                        {displayRole}
                                    </small>
                                </div>
                            )}
                        </div>

                        {showExpandedSidebar && (
                            <i className="bi bi-three-dots-vertical fs-5 text-white flex-shrink-0 ms-1"></i>
                        )}

                        {activityLogBadge && !isDropdownOpen && (
                            <span
                                className="sidebar-badge-retro-mini"
                                title={`${activityLogBadge} prunable activity log(s)`}
                            >
                                {activityLogBadge}
                            </span>
                        )}
                    </div>

                    {isDropdownOpen && (
                        <div
                            className="bg-white text-dark rounded p-2 fade-in"
                            style={{
                                position: "absolute",
                                bottom: "calc(100% + 10px)",
                                left: "0",
                                width: showExpandedSidebar ? "100%" : "250px",
                                minWidth: "240px",
                                border: "2px solid black",
                                boxShadow: "4px 4px 0px #000",
                                zIndex: 1050,
                            }}
                        >
                            <div className="px-3 py-2 border-bottom border-dark mb-1 bg-retro-bg rounded">
                                <span className="d-block small fw-bold text-muted font-monospace">
                                    SIGNED IN AS:
                                </span>
                                <span
                                    className="d-block text-truncate fw-bold text-dark font-monospace"
                                    title={user.email}
                                >
                                    {user.email}
                                </span>
                            </div>

                            <div className="d-flex flex-column py-1">
                                {activityLogPath && (
                                    <Link
                                        to={activityLogPath}
                                        onClick={() => {
                                            setHoveredItem(null);
                                            setIsDropdownOpen(false);
                                        }}
                                        onMouseEnter={() =>
                                            setHoveredItem("logs")
                                        }
                                        onMouseLeave={() =>
                                            setHoveredItem(null)
                                        }
                                        className="dropdown-item rounded d-flex align-items-center justify-content-between gap-2 px-3 py-2 fw-bold font-monospace small text-dark"
                                        style={{
                                            backgroundColor: isActivityLogActive
                                                ? "var(--color-bg)"
                                                : hoveredItem === "logs"
                                                  ? "#fff6e0"
                                                  : "transparent",
                                            transition:
                                                "background-color 0.15s ease",
                                        }}
                                    >
                                        <span className="d-flex align-items-center gap-2">
                                            <i className="bi bi-file-earmark-text-fill fs-6"></i>
                                            <span>Activity Logs</span>
                                        </span>
                                        {activityLogBadge && (
                                            <span className="sidebar-badge-retro">
                                                {activityLogBadge}
                                            </span>
                                        )}
                                    </Link>
                                )}

                                <button
                                    type="button"
                                    onClick={() => {
                                        setHoveredItem(null);
                                        setIsDropdownOpen(false);
                                        setShowTerms(true);
                                    }}
                                    onMouseEnter={() => setHoveredItem("terms")}
                                    onMouseLeave={() => setHoveredItem(null)}
                                    className="dropdown-item rounded d-flex align-items-center gap-2 px-3 py-2 fw-bold font-monospace small text-dark"
                                    style={{
                                        backgroundColor:
                                            hoveredItem === "terms"
                                                ? "#fff6e0"
                                                : "transparent",
                                        transition:
                                            "background-color 0.15s ease",
                                    }}
                                >
                                    <i
                                        className="bi bi-shield-lock-fill fs-6"
                                        style={{ color: "#F4D03F" }}
                                    ></i>
                                    <span>Terms &amp; Policy</span>
                                </button>

                                {helpPath && (
                                    <Link
                                        to={helpPath}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => {
                                            setHoveredItem(null);
                                            setIsDropdownOpen(false);
                                            if (isMobile) {
                                                setIsSidebarOpen(false);
                                            }
                                        }}
                                        onMouseEnter={() =>
                                            setHoveredItem("help")
                                        }
                                        onMouseLeave={() =>
                                            setHoveredItem(null)
                                        }
                                        className="dropdown-item rounded d-flex align-items-center gap-2 px-3 py-2 fw-bold font-monospace small text-dark"
                                        style={{
                                            backgroundColor: isHelpActive
                                                ? "var(--color-bg)"
                                                : hoveredItem === "help"
                                                  ? "#fff6e0"
                                                  : "transparent",
                                            transition:
                                                "background-color 0.15s ease",
                                        }}
                                    >
                                        <i className="bi bi-question-circle-fill fs-6 text-retro-primary"></i>
                                        <span>Help &amp; Guide</span>
                                    </Link>
                                )}
                            </div>

                            <hr className="border-dark opacity-25 my-2" />

                            <button
                                type="button"
                                onClick={handleLogout}
                                disabled={isLoggingOut}
                                className="btn btn-danger btn-sm btn-press-retro w-100 py-2 d-flex align-items-center justify-content-center gap-2 fw-bold font-monospace border border-2 border-dark"
                            >
                                <i className="bi bi-box-arrow-right"></i>
                                SIGN OUT
                            </button>
                        </div>
                    )}
                </div>
            </aside>

            <div
                className="flex-grow-1 d-flex flex-column min-w-0"
                style={{ overflowY: "auto", height: "100vh" }}
            >
                <header
                    className="py-2 px-3 px-md-4 ps-lg-5 bg-white d-flex align-items-center justify-content-between justify-content-lg-end gap-3 sticky-top"
                    style={{
                        zIndex: 900,
                        minHeight: "68px",
                        borderBottom: "2px solid #000",
                    }}
                >
                    {isMobile && !isSidebarOpen && (
                        <button
                            type="button"
                            onClick={() => setIsSidebarOpen(true)}
                            aria-label="Open sidebar"
                            className="btn-press-retro bg-white text-dark border border-2 border-dark rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 p-0"
                            style={{
                                width: "32px",
                                height: "32px",
                                boxShadow: "2px 2px 0 #000",
                            }}
                        >
                            <SidebarToggleIcon isOpen={false} size={15} />
                        </button>
                    )}

                    <div className="d-flex align-items-center gap-3 gap-md-4 ms-auto flex-shrink-0">
                        {currentPeriod.status === "ready" ? (
                            <>
                                <div
                                    className="d-inline-flex align-items-center gap-2"
                                    title="School Year"
                                >
                                    <span
                                        className="d-inline-flex align-items-center justify-content-center rounded-circle bg-warning text-dark border border-2 border-dark btn-action-retro flex-shrink-0"
                                        style={{
                                            width: "34px",
                                            height: "34px",
                                            boxShadow: "2px 2px 0 #000",
                                        }}
                                    >
                                        <i className="bi bi-calendar-event-fill"></i>
                                    </span>{" "}
                                    :
                                    <span
                                        className="fw-bold font-monospace text-dark text-uppercase"
                                        style={{ fontSize: "0.95rem" }}
                                    >
                                        {currentPeriod.school_year}
                                    </span>
                                </div>

                                {currentPeriod.term && (
                                    <div
                                        className="d-inline-flex align-items-center gap-2"
                                        title="Academic Term"
                                    >
                                        <span
                                            className="d-inline-flex align-items-center justify-content-center rounded-circle text-white border border-2 border-dark btn-action-retro flex-shrink-0"
                                            style={{
                                                width: "34px",
                                                height: "34px",
                                                backgroundColor:
                                                    "var(--color-primary)",
                                                boxShadow: "2px 2px 0 #000",
                                            }}
                                        >
                                            <i className="bi bi-bookmark-fill"></i>
                                        </span>{" "}
                                        :
                                        <span
                                            className="fw-bold font-monospace text-dark text-uppercase"
                                            style={{ fontSize: "0.95rem" }}
                                        >
                                            {currentPeriod.term}
                                        </span>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="d-inline-flex align-items-center gap-2">
                                <span
                                    className="d-inline-flex align-items-center justify-content-center rounded-circle bg-warning text-dark border border-2 border-dark btn-action-retro flex-shrink-0"
                                    style={{
                                        width: "34px",
                                        height: "34px",
                                        boxShadow: "2px 2px 0 #000",
                                    }}
                                >
                                    <i
                                        className={`bi ${
                                            currentPeriod.status === "offline"
                                                ? "bi-wifi-off"
                                                : currentPeriod.status ===
                                                    "empty"
                                                  ? "bi-calendar-x"
                                                  : "bi-hourglass-split"
                                        }`}
                                    ></i>
                                </span>{" "}
                                :
                                <span
                                    className="fw-bold font-monospace text-dark"
                                    style={{ fontSize: "0.95rem" }}
                                >
                                    {currentPeriod.status === "offline"
                                        ? "Offline"
                                        : currentPeriod.status === "empty"
                                          ? "No Schedule"
                                          : "Loading..."}
                                </span>
                            </div>
                        )}
                    </div>
                </header>

                <main className="p-3 p-md-4 flex-grow-1">
                    <Outlet />
                </main>

                <footer
                    className="py-3 px-4 bg-white small mt-auto"
                    style={{ borderTop: "2px solid #000" }}
                >
                    <div className="container-fluid font-monospace d-flex justify-content-end align-items-center">
                        <span className="text-dark fw-semibold">
                            © {new Date().getFullYear()} SmartEnroll.v2 System
                        </span>
                    </div>
                </footer>
            </div>

            <Loading show={isLoggingOut} message="SIGNING OUT..." />

            <TermsModal
                show={showTerms}
                handleClose={() => setShowTerms(false)}
            />
        </div>
    );
}
