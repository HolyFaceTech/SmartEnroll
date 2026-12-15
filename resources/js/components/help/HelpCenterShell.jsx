import React, {
    useMemo,
    useState,
    useRef,
    useEffect,
    useCallback,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { Accordion } from "react-bootstrap";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";
import TermsModal from "../shared/TermsModal";
import { clearAuthSession, getAuthSession } from "../../utils/authSession";

const SEARCH_DEBOUNCE_MS = 500;
const PAGINATION_DEBOUNCE_MS = 250;
const LOADING_FLASH_MS = 220;

const ROLE_LABELS = {
    admin: "System Admin",
    administrator: "System Admin",
    "system admin": "System Admin",
    head: "Head Registrar",
    "head registrar": "Head Registrar",
    staff: "Registrar Staff",
    "registrar staff": "Registrar Staff",
};

const CALLOUT_STYLES = {
    info: {
        bg: "#E3F2FD",
        border: "#0D6EFD",
        icon: "bi-info-circle-fill text-primary",
        label: "NOTE",
    },
    warning: {
        bg: "#FFF8E1",
        border: "#D97706",
        icon: "bi-exclamation-triangle-fill text-warning",
        label: "IMPORTANT",
    },
    danger: {
        bg: "#FDECEC",
        border: "#DC3545",
        icon: "bi-shield-exclamation text-danger",
        label: "CRITICAL RULE",
    },
    success: {
        bg: "#E8F8F0",
        border: "#198754",
        icon: "bi-check-circle-fill text-success",
        label: "BEST PRACTICE",
    },
};

function moduleMatchesQuery(mod, q) {
    if (!q) return true;
    const haystacks = [
        mod.title,
        mod.shortTitle,
        mod.tagline,
        mod.overview,
        mod.route,
        ...(mod.permissions?.allowed || []),
        ...(mod.permissions?.restricted || []),
    ];

    (mod.sections || []).forEach((sec) => {
        haystacks.push(sec.title, sec.badge, sec.summary);
        (sec.steps || []).forEach((s) =>
            haystacks.push(
                typeof s === "string" ? s : `${s.title} ${s.detail}`,
            ),
        );
        (sec.bullets || []).forEach((b) =>
            haystacks.push(typeof b === "string" ? b : `${b.label} ${b.text}`),
        );
        (sec.callouts || []).forEach((c) => haystacks.push(c.title, c.text));
        if (sec.table) {
            haystacks.push(...(sec.table.headers || []));
            (sec.table.rows || []).forEach((r) => haystacks.push(...r));
        }
    });

    (mod.faqs || []).forEach((f) => haystacks.push(f.q, f.a));

    return haystacks.filter(Boolean).join(" ").toLowerCase().includes(q);
}

export default function HelpCenterShell({
    roleBadge = "PORTAL GUIDE",
    roleBadgeBg = "var(--color-primary)",
    roleBadgeText = "text-white",
    title = "SYSTEM HELP & USER GUIDE",
    subtitle = "Complete operational reference and workflow manual.",
    backPath = "/",
    backLabel = "BACK TO DASHBOARD",
    showUserMenu = false,
    activityLogPath = "",
    checkMaintenance = false,
    defaultUser = { name: "User", email: "user@test.com", role: "User" },
    quickFacts = [],
    modules = [],
}) {
    const navigate = useNavigate();
    const mainScrollRef = useRef(null);
    const dropdownRef = useRef(null);
    const searchDebounceRef = useRef(null);
    const searchFlashRef = useRef(null);
    const paginationDebounceRef = useRef(null);
    const paginationFlashRef = useRef(null);
    const isInitialSearchMount = useRef(true);
    const targetIndexRef = useRef(0);

    const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 992);

    const [activeModuleId, setActiveModuleId] = useState(modules[0]?.id || "");
    const [pendingPageIndex, setPendingPageIndex] = useState(0);
    const [isPaginating, setIsPaginating] = useState(false);

    const [searchInput, setSearchInput] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [viewAllMode, setViewAllMode] = useState(false);

    const [transitionLoading, setTransitionLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState("LOADING...");

    const [user, setUser] = useState(defaultUser);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [hoveredItem, setHoveredItem] = useState(null);
    const [showTerms, setShowTerms] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const getRoleLabel = (role) => {
        const key = String(role || "")
            .trim()
            .toLowerCase();
        return ROLE_LABELS[key] || role || defaultUser.role;
    };

    const scrollMainToTop = useCallback(() => {
        if (mainScrollRef.current) {
            mainScrollRef.current.scrollTo({ top: 0, behavior: "smooth" });
        }
    }, []);

    const clearAllTimers = useCallback(() => {
        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
            searchDebounceRef.current = null;
        }
        if (searchFlashRef.current) {
            clearTimeout(searchFlashRef.current);
            searchFlashRef.current = null;
        }
        if (paginationDebounceRef.current) {
            clearTimeout(paginationDebounceRef.current);
            paginationDebounceRef.current = null;
        }
        if (paginationFlashRef.current) {
            clearTimeout(paginationFlashRef.current);
            paginationFlashRef.current = null;
        }
    }, []);

    useEffect(() => {
        const handleResize = () => setIsDesktop(window.innerWidth >= 992);
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    useEffect(() => clearAllTimers, [clearAllTimers]);

    useEffect(() => {
        if (isInitialSearchMount.current) {
            isInitialSearchMount.current = false;
            return;
        }

        const nextQuery = searchInput.trim().toLowerCase();

        if (nextQuery === debouncedSearch) {
            return;
        }

        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
        }
        if (searchFlashRef.current) {
            clearTimeout(searchFlashRef.current);
        }

        searchDebounceRef.current = setTimeout(() => {
            setLoadingMessage(
                nextQuery ? "SEARCHING GUIDE..." : "RESTORING GUIDE...",
            );
            setTransitionLoading(true);

            searchFlashRef.current = setTimeout(() => {
                setDebouncedSearch(nextQuery);
                setTransitionLoading(false);
                scrollMainToTop();
                searchFlashRef.current = null;
            }, LOADING_FLASH_MS);

            searchDebounceRef.current = null;
        }, SEARCH_DEBOUNCE_MS);

        return () => {
            if (searchDebounceRef.current) {
                clearTimeout(searchDebounceRef.current);
            }
        };
    }, [searchInput, debouncedSearch, scrollMainToTop]);

    useEffect(() => {
        if (!showUserMenu) return;

        const session = getAuthSession();
        if (!session?.token || !session?.user) {
            navigate("/login", { replace: true });
            return;
        }

        const parsedUser = session.user;
        const displayName = parsedUser.first_name
            ? [
                  parsedUser.first_name,
                  parsedUser.middle_name,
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
    }, [showUserMenu, navigate]);

    useEffect(() => {
        if (!showUserMenu) return;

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
    }, [showUserMenu]);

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

        verifyMaintenance();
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
            clearAuthSession();
            setIsLoggingOut(false);
            navigate("/login", { replace: true });
        }
    };

    const filteredModules = useMemo(() => {
        if (!debouncedSearch) return modules;
        return modules.filter((m) => moduleMatchesQuery(m, debouncedSearch));
    }, [modules, debouncedSearch]);

    const currentIndex = useMemo(() => {
        const idx = modules.findIndex((m) => m.id === activeModuleId);
        return idx >= 0 ? idx : 0;
    }, [modules, activeModuleId]);

    const activeModule = modules[currentIndex] || null;

    const displayedModules = useMemo(() => {
        if (debouncedSearch) return filteredModules;
        if (viewAllMode) return modules;
        return activeModule ? [activeModule] : [];
    }, [debouncedSearch, filteredModules, viewAllMode, modules, activeModule]);

    const handleSelectModule = (id) => {
        clearAllTimers();
        const nextIdx = Math.max(
            0,
            modules.findIndex((m) => m.id === id),
        );
        targetIndexRef.current = nextIdx;
        setPendingPageIndex(nextIdx);
        setIsPaginating(false);
        setTransitionLoading(false);
        setSearchInput("");
        setDebouncedSearch("");
        setViewAllMode(false);
        setActiveModuleId(id);
        scrollMainToTop();
    };

    const handleDebouncedPaginate = (delta) => {
        if (modules.length === 0) return;

        const baseIdx = isPaginating ? targetIndexRef.current : currentIndex;
        const nextIdx = Math.min(
            Math.max(baseIdx + delta, 0),
            modules.length - 1,
        );

        if (nextIdx === baseIdx) return;

        targetIndexRef.current = nextIdx;
        setPendingPageIndex(nextIdx);
        setIsPaginating(true);

        if (paginationDebounceRef.current) {
            clearTimeout(paginationDebounceRef.current);
        }
        if (paginationFlashRef.current) {
            clearTimeout(paginationFlashRef.current);
        }

        paginationDebounceRef.current = setTimeout(() => {
            setLoadingMessage("LOADING MODULE...");
            setTransitionLoading(true);

            paginationFlashRef.current = setTimeout(() => {
                const targetMod = modules[nextIdx];
                if (targetMod) {
                    setActiveModuleId(targetMod.id);
                    scrollMainToTop();
                }
                setIsPaginating(false);
                setTransitionLoading(false);
                paginationFlashRef.current = null;
            }, LOADING_FLASH_MS);

            paginationDebounceRef.current = null;
        }, PAGINATION_DEBOUNCE_MS);
    };

    const handleResetSearch = () => {
        clearAllTimers();
        setTransitionLoading(false);
        setSearchInput("");
        setDebouncedSearch("");
        scrollMainToTop();
    };

    const handleToggleViewAll = () => {
        clearAllTimers();
        setIsPaginating(false);
        setTransitionLoading(false);
        setViewAllMode((v) => !v);
        scrollMainToTop();
    };

    const displayRole = getRoleLabel(user.role);
    const activePageIndex = isPaginating ? pendingPageIndex : currentIndex;
    const totalModules = modules.length;
    const showPagination = !debouncedSearch && !viewAllMode && totalModules > 0;

    return (
        <div
            className={`${
                isDesktop ? "vh-100 overflow-hidden" : "min-vh-100"
            } d-flex flex-column py-3 px-3 px-md-4 font-monospace`}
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
                className="container-xl d-flex flex-column flex-grow-1 fade-in"
                style={{ minHeight: 0 }}
            >
                <div
                    className="card-retro bg-white mb-3 flex-shrink-0"
                    style={{
                        border: "2px solid #000",
                        position: "relative",
                        zIndex: 30,
                    }}
                >
                    <div
                        className="p-3 px-md-4 d-flex flex-column flex-lg-row justify-content-between align-items-start align-items-lg-center gap-3 border-bottom border-2 border-dark"
                        style={{
                            backgroundColor: "var(--color-primary)",
                            borderTopLeftRadius: "6px",
                            borderTopRightRadius: "6px",
                        }}
                    >
                        <div className="text-white">
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                <span
                                    className={`badge rounded-0 border border-2 border-dark px-2 py-1 fw-bold btn-action-retro ${roleBadgeText}`}
                                    style={{
                                        backgroundColor: roleBadgeBg,
                                    }}
                                >
                                    <i className="bi bi-shield-check me-1"></i>
                                    {roleBadge}
                                </span>
                                <span className="badge rounded-0 bg-white text-dark border border-2 border-dark px-2 py-1 fw-bold btn-action-retro">
                                    {totalModules} MODULES COVERED
                                </span>
                            </div>
                            <h3
                                className="fw-bold mb-1 text-white"
                                style={{ textShadow: "2px 2px 0 #000" }}
                            >
                                <i className="bi bi-book-half me-2 text-warning"></i>
                                {title}
                            </h3>
                            <p className="mb-0 small text-white opacity-90">
                                {subtitle}
                            </p>
                        </div>

                        <div className="d-flex flex-wrap align-items-center gap-2 flex-shrink-0">
                            <Link
                                to={backPath}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-sm btn-dark btn-press-retro border border-2 border-dark fw-bold px-4 py-2 text-white text-decoration-none d-inline-flex align-items-center"
                            >
                                <i className="bi bi-arrow-left-circle-fill me-2 text-warning"></i>
                                {backLabel}
                            </Link>

                            {/* Clickable Avatar + Name + Role Dropdown (matching PortalLayout) */}
                            {showUserMenu && (
                                <div
                                    ref={dropdownRef}
                                    className="dropdown position-relative flex-shrink-0"
                                >
                                    <div
                                        role="button"
                                        tabIndex={0}
                                        onClick={() =>
                                            setIsDropdownOpen((prev) => !prev)
                                        }
                                        onKeyDown={(e) => {
                                            if (
                                                e.key === "Enter" ||
                                                e.key === " "
                                            ) {
                                                e.preventDefault();
                                                setIsDropdownOpen(
                                                    (prev) => !prev,
                                                );
                                            }
                                        }}
                                        aria-expanded={isDropdownOpen}
                                        aria-label="Account menu"
                                        className="d-flex align-items-center justify-content-between text-white text-decoration-none rounded p-1 pe-2"
                                        style={{
                                            cursor: "pointer",
                                            border: "2px solid white",
                                            backgroundColor: isDropdownOpen
                                                ? "rgba(255, 255, 255, 0.15)"
                                                : "rgba(0, 0, 0, 0.18)",
                                            transition: "all 0.12s ease",
                                            minWidth: "205px",
                                        }}
                                    >
                                        <div className="d-flex align-items-center overflow-hidden">
                                            <img
                                                src={`https://ui-avatars.com/api/?name=${encodeURIComponent(
                                                    user.name || "User",
                                                )}&background=000000&color=fff&bold=true`}
                                                alt={user.name}
                                                width={36}
                                                height={36}
                                                className="rounded-circle border border-2 border-white flex-shrink-0"
                                            />
                                            <div
                                                className="ms-2 overflow-hidden"
                                                style={{ lineHeight: "1.2" }}
                                            >
                                                <strong
                                                    className="d-block text-truncate font-monospace small"
                                                    style={{
                                                        maxWidth: "135px",
                                                    }}
                                                    title={user.name}
                                                >
                                                    {user.name}
                                                </strong>
                                                <small
                                                    className="d-block text-truncate text-uppercase text-warning"
                                                    style={{
                                                        maxWidth: "135px",
                                                        fontSize: "0.66rem",
                                                        letterSpacing: "0.5px",
                                                        fontWeight: "800",
                                                    }}
                                                >
                                                    {displayRole}
                                                </small>
                                            </div>
                                        </div>

                                        <i className="bi bi-three-dots-vertical fs-6 text-white flex-shrink-0 ms-1"></i>
                                    </div>

                                    {isDropdownOpen && (
                                        <div
                                            className="bg-white text-dark rounded p-2 fade-in"
                                            style={{
                                                position: "absolute",
                                                top: "calc(100% + 10px)",
                                                right: "0",
                                                width: "255px",
                                                border: "2px solid black",
                                                boxShadow: "4px 4px 0px #000",
                                                zIndex: 1050,
                                            }}
                                        >
                                            <div className="px-3 py-2 border-bottom border-dark mb-1 bg-retro-bg rounded">
                                                <span className="d-block small fw-bold text-muted font-monospace">
                                                    SIGNED IN AS
                                                </span>
                                                <span
                                                    className="d-block text-truncate fw-bold text-dark font-monospace"
                                                    title={user.email}
                                                >
                                                    {user.email}
                                                </span>
                                            </div>

                                            <div className="d-flex flex-column py-1">
                                                <Link
                                                    to={backPath}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    onClick={() => {
                                                        setHoveredItem(null);
                                                        setIsDropdownOpen(
                                                            false,
                                                        );
                                                    }}
                                                    onMouseEnter={() =>
                                                        setHoveredItem(
                                                            "dashboard",
                                                        )
                                                    }
                                                    onMouseLeave={() =>
                                                        setHoveredItem(null)
                                                    }
                                                    className="dropdown-item rounded d-flex align-items-center gap-2 px-3 py-2 fw-bold font-monospace small text-dark"
                                                    style={{
                                                        backgroundColor:
                                                            hoveredItem ===
                                                            "dashboard"
                                                                ? "#fff6e0"
                                                                : "transparent",
                                                        transition:
                                                            "background-color 0.15s ease",
                                                    }}
                                                >
                                                    <i className="bi bi-speedometer2 fs-6 text-retro-primary"></i>
                                                    <span>Dashboard</span>
                                                </Link>

                                                {activityLogPath && (
                                                    <Link
                                                        to={activityLogPath}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        onClick={() => {
                                                            setHoveredItem(
                                                                null,
                                                            );
                                                            setIsDropdownOpen(
                                                                false,
                                                            );
                                                        }}
                                                        onMouseEnter={() =>
                                                            setHoveredItem(
                                                                "logs",
                                                            )
                                                        }
                                                        onMouseLeave={() =>
                                                            setHoveredItem(null)
                                                        }
                                                        className="dropdown-item rounded d-flex align-items-center gap-2 px-3 py-2 fw-bold font-monospace small text-dark"
                                                        style={{
                                                            backgroundColor:
                                                                hoveredItem ===
                                                                "logs"
                                                                    ? "#fff6e0"
                                                                    : "transparent",
                                                            transition:
                                                                "background-color 0.15s ease",
                                                        }}
                                                    >
                                                        <i className="bi bi-file-earmark-text-fill fs-6"></i>
                                                        <span>
                                                            Activity Logs
                                                        </span>
                                                    </Link>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setHoveredItem(null);
                                                        setIsDropdownOpen(
                                                            false,
                                                        );
                                                        setShowTerms(true);
                                                    }}
                                                    onMouseEnter={() =>
                                                        setHoveredItem("terms")
                                                    }
                                                    onMouseLeave={() =>
                                                        setHoveredItem(null)
                                                    }
                                                    className="dropdown-item rounded d-flex align-items-center gap-2 px-3 py-2 fw-bold font-monospace small text-dark"
                                                    style={{
                                                        backgroundColor:
                                                            hoveredItem ===
                                                            "terms"
                                                                ? "#fff6e0"
                                                                : "transparent",
                                                        transition:
                                                            "background-color 0.15s ease",
                                                    }}
                                                >
                                                    <i
                                                        className="bi bi-shield-lock-fill fs-6"
                                                        style={{
                                                            color: "#F4D03F",
                                                        }}
                                                    ></i>
                                                    <span>
                                                        Terms &amp; Policy
                                                    </span>
                                                </button>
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
                            )}
                        </div>
                    </div>

                    <div
                        className="p-3 px-md-4 bg-light"
                        style={{
                            borderBottomLeftRadius: "6px",
                            borderBottomRightRadius: "6px",
                        }}
                    >
                        {quickFacts.length > 0 && (
                            <div className="row g-2 mb-3">
                                {quickFacts.map((fact, idx) => (
                                    <div key={idx} className="col-6 col-md-3">
                                        <div className="bg-white p-2 px-3 h-100 border border-2 border-dark rounded">
                                            <div
                                                className="text-muted fw-bold text-uppercase"
                                                style={{ fontSize: "0.72rem" }}
                                            >
                                                <i
                                                    className={`bi ${fact.icon} me-2 text-retro-primary`}
                                                ></i>
                                                {fact.label}
                                            </div>
                                            <div className="fw-bold text-dark small mt-1">
                                                {fact.value}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="d-flex flex-column flex-md-row justify-content-between align-items-stretch align-items-md-center gap-2">
                            <div className="d-flex align-items-center">
                                <button
                                    type="button"
                                    onClick={handleToggleViewAll}
                                    className={`btn btn-sm btn-press-retro border border-2 border-dark fw-bold px-3 py-2 ${
                                        viewAllMode
                                            ? "bg-warning text-dark"
                                            : "bg-primary text-white"
                                    }`}
                                >
                                    <i
                                        className={`bi ${
                                            viewAllMode
                                                ? "bi-layout-sidebar-inset"
                                                : "bi-collection-fill"
                                        } me-2`}
                                    ></i>
                                    {viewAllMode
                                        ? "SINGLE MODULE VIEW"
                                        : "VIEW ALL MODULES"}
                                </button>
                            </div>

                            <div
                                className="input-group ms-md-auto"
                                style={{
                                    maxWidth: isDesktop ? "320px" : "100%",
                                }}
                            >
                                <span className="input-group-text bg-white border-dark border-2 border-end-0">
                                    <i className="bi bi-search text-dark"></i>
                                </span>
                                <input
                                    type="text"
                                    className="form-control border-dark border-2 border-start-0 ps-2 font-monospace shadow-none"
                                    placeholder="Search guide topics..."
                                    value={searchInput}
                                    onChange={(e) =>
                                        setSearchInput(e.target.value)
                                    }
                                    aria-label="Search help topics"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div
                    className={`row gx-3 gy-3 gy-lg-0 flex-grow-1 ${
                        isDesktop ? "overflow-hidden" : ""
                    }`}
                    style={{ minHeight: 0 }}
                >
                    <div
                        className={`col-12 col-lg-3 d-flex flex-column ${
                            isDesktop ? "h-100" : ""
                        }`}
                        style={{ minHeight: 0 }}
                    >
                        <div
                            className="card-retro p-3 d-flex flex-column text-white"
                            style={{
                                backgroundColor: "var(--color-primary)",
                                maxHeight: isDesktop ? "95%" : "none",
                                minHeight: 0,
                            }}
                        >
                            <div className="d-flex align-items-center justify-content-between pb-2 mb-2 border-bottom border-2 border-dark flex-shrink-0">
                                <span
                                    className="fw-bold small text-uppercase text-white"
                                    style={{
                                        letterSpacing: "1px",
                                        textShadow: "1px 1px 0 #000",
                                    }}
                                >
                                    <i className="bi bi-list-ul me-2 text-warning"></i>
                                    MODULES ({totalModules})
                                </span>
                            </div>

                            <nav
                                aria-label="Help modules navigation"
                                className="flex-grow-1 sidebar-scroll-area py-1"
                                style={{
                                    overflowY: isDesktop ? "auto" : "visible",
                                    overflowX: "hidden",
                                    paddingRight: "6px",
                                    minHeight: 0,
                                }}
                            >
                                <ul className="nav flex-column gap-2 pb-2 ps-1 pe-2">
                                    {modules.map((mod, idx) => {
                                        const isActive =
                                            !debouncedSearch &&
                                            !viewAllMode &&
                                            idx === activePageIndex;
                                        const isMatch =
                                            !debouncedSearch ||
                                            filteredModules.some(
                                                (f) => f.id === mod.id,
                                            );

                                        return (
                                            <li
                                                className="nav-item"
                                                key={mod.id}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleSelectModule(
                                                            mod.id,
                                                        )
                                                    }
                                                    aria-current={
                                                        isActive
                                                            ? "page"
                                                            : undefined
                                                    }
                                                    className={`nav-link w-100 text-start d-flex align-items-center justify-content-between gap-2 mb-0 fw-bold px-3 py-2 ${
                                                        isActive
                                                            ? "btn-press-retro bg-retro-bg text-dark border border-2 border-dark rounded"
                                                            : "nav-link-retro"
                                                    }`}
                                                    style={{
                                                        letterSpacing: "0.5px",
                                                        opacity: isMatch
                                                            ? 1
                                                            : 0.45,
                                                    }}
                                                >
                                                    <span className="d-flex align-items-center gap-2 text-truncate">
                                                        <i
                                                            className={`bi ${mod.icon} fs-6 flex-shrink-0`}
                                                        ></i>
                                                        <span className="text-truncate small">
                                                            {idx + 1}.{" "}
                                                            {mod.shortTitle ||
                                                                mod.title}
                                                        </span>
                                                    </span>
                                                    <span
                                                        className={`badge rounded-0 flex-shrink-0 btn-action-retro ${
                                                            isActive
                                                                ? "bg-dark text-warning border border-dark"
                                                                : "bg-dark text-white"
                                                        }`}
                                                    >
                                                        {
                                                            (mod.sections || [])
                                                                .length
                                                        }
                                                    </span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </nav>
                        </div>
                    </div>

                    <div
                        ref={mainScrollRef}
                        className={`col-12 col-lg-9 retro-scroll-area ${
                            isDesktop ? "h-100 pe-lg-2 pb-2" : ""
                        }`}
                        style={{
                            overflowY: isDesktop ? "auto" : "visible",
                            overflowX: "hidden",
                            minHeight: 0,
                        }}
                    >
                        {displayedModules.length === 0 ? (
                            <div className="card-retro bg-white p-5 text-center">
                                <i
                                    className="bi bi-folder-x text-muted"
                                    style={{ fontSize: "4rem" }}
                                ></i>
                                <h5 className="fw-bold text-dark">
                                    NO MATCHING GUIDE TOPICS FOUND
                                </h5>
                                <p className="small text-muted mb-3">
                                    We couldn't find any records matching your
                                    criteria.
                                </p>
                                <button
                                    type="button"
                                    className="btn btn-retro border-2 border-dark fw-bold btn-press-retro px-4 py-2 text-dark"
                                    onClick={handleResetSearch}
                                >
                                    <i className="bi bi-arrow-clockwise me-2"></i>
                                    RESET SEARCH
                                </button>
                            </div>
                        ) : (
                            <div className="d-flex flex-column gap-4">
                                {displayedModules.map((mod) => (
                                    <section
                                        key={mod.id}
                                        className="card-retro bg-white overflow-hidden"
                                    >
                                        <div
                                            className="p-3 p-md-4 border-bottom border-2 border-dark d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3"
                                            style={{
                                                backgroundColor:
                                                    "var(--color-bg)",
                                            }}
                                        >
                                            <div>
                                                <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                                    <span className="badge bg-dark text-warning rounded-0 border border-dark px-2 py-1 btn-action-retro">
                                                        <i
                                                            className={`bi ${mod.icon} me-2`}
                                                        ></i>
                                                        MODULE GUIDE
                                                    </span>
                                                    {mod.accessBadge && (
                                                        <span className="badge bg-white text-dark rounded-0 border border-dark px-2 py-1 btn-action-retro">
                                                            {mod.accessBadge}
                                                        </span>
                                                    )}
                                                </div>
                                                <h4 className="fw-bold text-dark mb-1">
                                                    {mod.title}
                                                </h4>
                                                {mod.tagline && (
                                                    <p className="small text-dark opacity-75 mb-0">
                                                        {mod.tagline}
                                                    </p>
                                                )}
                                            </div>

                                            {mod.route && (
                                                <Link
                                                    to={mod.route}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="btn btn-sm btn-primary btn-press-retro border border-2 border-dark fw-bold px-4 py-2 text-white text-decoration-none d-inline-flex align-items-center"
                                                >
                                                    <i className="bi bi-box-arrow-up-right me-2"></i>
                                                    OPEN
                                                </Link>
                                            )}
                                        </div>

                                        <div className="p-3 p-md-4">
                                            {mod.overview && (
                                                <p className="small text-dark mb-4 lh-base">
                                                    {mod.overview}
                                                </p>
                                            )}

                                            {mod.permissions && (
                                                <div className="row g-3 mb-4">
                                                    {mod.permissions.allowed
                                                        ?.length > 0 && (
                                                        <div className="col-12 col-md-6">
                                                            <div className="p-3 h-100 rounded border border-2 border-dark bg-light">
                                                                <div className="fw-bold small text-success mb-2 text-uppercase">
                                                                    <i className="bi bi-check-circle-fill me-1"></i>
                                                                    ALLOWED
                                                                    ACTIONS
                                                                </div>
                                                                <ul className="small mb-0 ps-3">
                                                                    {mod.permissions.allowed.map(
                                                                        (
                                                                            item,
                                                                            i,
                                                                        ) => (
                                                                            <li
                                                                                key={
                                                                                    i
                                                                                }
                                                                                className="mb-1"
                                                                            >
                                                                                {
                                                                                    item
                                                                                }
                                                                            </li>
                                                                        ),
                                                                    )}
                                                                </ul>
                                                            </div>
                                                        </div>
                                                    )}
                                                    {mod.permissions.restricted
                                                        ?.length > 0 && (
                                                        <div className="col-12 col-md-6">
                                                            <div className="p-3 h-100 rounded border border-2 border-dark bg-light">
                                                                <div className="fw-bold small text-danger mb-2 text-uppercase">
                                                                    <i className="bi bi-slash-circle-fill me-1"></i>
                                                                    RESTRICTIONS
                                                                    / GUARDRAILS
                                                                </div>
                                                                <ul className="small mb-0 ps-3">
                                                                    {mod.permissions.restricted.map(
                                                                        (
                                                                            item,
                                                                            i,
                                                                        ) => (
                                                                            <li
                                                                                key={
                                                                                    i
                                                                                }
                                                                                className="mb-1"
                                                                            >
                                                                                {
                                                                                    item
                                                                                }
                                                                            </li>
                                                                        ),
                                                                    )}
                                                                </ul>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            <div className="d-flex flex-column gap-4">
                                                {(mod.sections || []).map(
                                                    (sec, sIdx) => (
                                                        <div
                                                            key={sIdx}
                                                            className="p-3 p-md-4 rounded border border-2 border-dark bg-white"
                                                        >
                                                            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-2 mb-3 border-bottom border-dark">
                                                                <h6 className="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                                                                    {sec.icon && (
                                                                        <i
                                                                            className={`bi ${sec.icon} text-retro-primary fs-5`}
                                                                        ></i>
                                                                    )}
                                                                    <span>
                                                                        {
                                                                            sec.title
                                                                        }
                                                                    </span>
                                                                </h6>
                                                                {sec.badge && (
                                                                    <span className="badge bg-dark text-white rounded-0 small btn-action-retro">
                                                                        {
                                                                            sec.badge
                                                                        }
                                                                    </span>
                                                                )}
                                                            </div>

                                                            {sec.summary && (
                                                                <p className="small text-muted mb-3">
                                                                    {
                                                                        sec.summary
                                                                    }
                                                                </p>
                                                            )}

                                                            {sec.steps?.length >
                                                                0 && (
                                                                <ul className="list-unstyled mb-3">
                                                                    {sec.steps.map(
                                                                        (
                                                                            step,
                                                                            stIdx,
                                                                        ) => (
                                                                            <li
                                                                                key={
                                                                                    stIdx
                                                                                }
                                                                                className="d-flex align-items-start gap-2 mb-2 small"
                                                                            >
                                                                                <span className="step-badge flex-shrink-0 mt-1 btn-action-retro">
                                                                                    {stIdx +
                                                                                        1}
                                                                                </span>
                                                                                <div className="lh-base">
                                                                                    {typeof step ===
                                                                                    "string" ? (
                                                                                        step
                                                                                    ) : (
                                                                                        <>
                                                                                            <strong className="text-dark">
                                                                                                {
                                                                                                    step.title
                                                                                                }

                                                                                                :{" "}
                                                                                            </strong>
                                                                                            <span>
                                                                                                {
                                                                                                    step.detail
                                                                                                }
                                                                                            </span>
                                                                                        </>
                                                                                    )}
                                                                                </div>
                                                                            </li>
                                                                        ),
                                                                    )}
                                                                </ul>
                                                            )}

                                                            {sec.bullets
                                                                ?.length >
                                                                0 && (
                                                                <ul className="small mb-3 ps-3 lh-base">
                                                                    {sec.bullets.map(
                                                                        (
                                                                            b,
                                                                            bIdx,
                                                                        ) => (
                                                                            <li
                                                                                key={
                                                                                    bIdx
                                                                                }
                                                                                className="mb-1"
                                                                            >
                                                                                {typeof b ===
                                                                                "string" ? (
                                                                                    b
                                                                                ) : (
                                                                                    <>
                                                                                        <strong className="text-dark">
                                                                                            {
                                                                                                b.label
                                                                                            }

                                                                                            :{" "}
                                                                                        </strong>
                                                                                        <span>
                                                                                            {
                                                                                                b.text
                                                                                            }
                                                                                        </span>
                                                                                    </>
                                                                                )}
                                                                            </li>
                                                                        ),
                                                                    )}
                                                                </ul>
                                                            )}

                                                            {sec.table && (
                                                                <div className="table-responsive mb-3 border border-2 border-dark rounded">
                                                                    <table className="table table-sm table-striped align-middle mb-0 small">
                                                                        <thead className="table-dark">
                                                                            <tr>
                                                                                {sec.table.headers.map(
                                                                                    (
                                                                                        h,
                                                                                        hIdx,
                                                                                    ) => (
                                                                                        <th
                                                                                            key={
                                                                                                hIdx
                                                                                            }
                                                                                            className="py-2 px-3 text-uppercase"
                                                                                        >
                                                                                            {
                                                                                                h
                                                                                            }
                                                                                        </th>
                                                                                    ),
                                                                                )}
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody>
                                                                            {sec.table.rows.map(
                                                                                (
                                                                                    row,
                                                                                    rIdx,
                                                                                ) => (
                                                                                    <tr
                                                                                        key={
                                                                                            rIdx
                                                                                        }
                                                                                    >
                                                                                        {row.map(
                                                                                            (
                                                                                                cell,
                                                                                                cIdx,
                                                                                            ) => (
                                                                                                <td
                                                                                                    key={
                                                                                                        cIdx
                                                                                                    }
                                                                                                    className={`py-2 px-3 ${
                                                                                                        cIdx ===
                                                                                                        0
                                                                                                            ? "fw-bold text-dark"
                                                                                                            : ""
                                                                                                    }`}
                                                                                                >
                                                                                                    {
                                                                                                        cell
                                                                                                    }
                                                                                                </td>
                                                                                            ),
                                                                                        )}
                                                                                    </tr>
                                                                                ),
                                                                            )}
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            )}

                                                            {sec.callouts
                                                                ?.length >
                                                                0 && (
                                                                <div className="d-flex flex-column gap-2">
                                                                    {sec.callouts.map(
                                                                        (
                                                                            c,
                                                                            cIdx,
                                                                        ) => {
                                                                            const style =
                                                                                CALLOUT_STYLES[
                                                                                    c
                                                                                        .type
                                                                                ] ||
                                                                                CALLOUT_STYLES.info;
                                                                            return (
                                                                                <div
                                                                                    key={
                                                                                        cIdx
                                                                                    }
                                                                                    className="p-3 rounded small"
                                                                                    style={{
                                                                                        backgroundColor:
                                                                                            style.bg,
                                                                                        border: "2px solid #000",
                                                                                        borderLeft: `6px solid ${style.border}`,
                                                                                    }}
                                                                                >
                                                                                    <div className="fw-bold text-dark mb-1">
                                                                                        <i
                                                                                            className={`bi ${style.icon} me-2`}
                                                                                        ></i>
                                                                                        {c.title ||
                                                                                            style.label}
                                                                                    </div>
                                                                                    <div className="text-dark lh-base">
                                                                                        {
                                                                                            c.text
                                                                                        }
                                                                                    </div>
                                                                                </div>
                                                                            );
                                                                        },
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ),
                                                )}
                                            </div>

                                            {mod.faqs?.length > 0 && (
                                                <div className="mt-4">
                                                    <h6 className="fw-bold text-dark text-uppercase mb-2">
                                                        <i className="bi bi-patch-question-fill me-2 text-retro-primary"></i>
                                                        TROUBLESHOOTING &amp;
                                                        COMMON QUESTIONS
                                                    </h6>
                                                    <Accordion className="accordion-admin">
                                                        {mod.faqs.map(
                                                            (faq, fIdx) => (
                                                                <Accordion.Item
                                                                    key={fIdx}
                                                                    eventKey={String(
                                                                        fIdx,
                                                                    )}
                                                                    className="rounded-0 mb-2 border border-2 border-dark"
                                                                >
                                                                    <Accordion.Header>
                                                                        <span className="small fw-bold">
                                                                            {
                                                                                faq.q
                                                                            }
                                                                        </span>
                                                                    </Accordion.Header>
                                                                    <Accordion.Body className="bg-white small lh-base">
                                                                        {faq.a}
                                                                    </Accordion.Body>
                                                                </Accordion.Item>
                                                            ),
                                                        )}
                                                    </Accordion>
                                                </div>
                                            )}
                                        </div>

                                        {showPagination && (
                                            <div
                                                className="card-footer bg-white py-3 px-4 d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2"
                                                style={{
                                                    borderTop:
                                                        "2px solid black",
                                                }}
                                            >
                                                <small className="text-muted font-monospace">
                                                    Showing{" "}
                                                    <strong>
                                                        {activePageIndex + 1}
                                                    </strong>{" "}
                                                    of{" "}
                                                    <strong>
                                                        {totalModules}
                                                    </strong>{" "}
                                                    modules
                                                </small>
                                                <nav aria-label="Help module pagination">
                                                    <ul className="pagination pagination-sm mb-0">
                                                        <li
                                                            className={`page-item ${
                                                                activePageIndex ===
                                                                0
                                                                    ? "disabled"
                                                                    : ""
                                                            }`}
                                                        >
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    activePageIndex ===
                                                                    0
                                                                }
                                                                className="page-link border-2 border-dark text-dark fw-bold rounded-0 me-1"
                                                                onClick={() =>
                                                                    handleDebouncedPaginate(
                                                                        -1,
                                                                    )
                                                                }
                                                            >
                                                                &laquo; PREV
                                                            </button>
                                                        </li>
                                                        <li className="page-item disabled">
                                                            <span className="page-link border-2 border-dark text-dark fw-bold rounded-0 mx-1 bg-warning">
                                                                PAGE{" "}
                                                                {activePageIndex +
                                                                    1}{" "}
                                                                OF{" "}
                                                                {totalModules ||
                                                                    1}
                                                            </span>
                                                        </li>
                                                        <li
                                                            className={`page-item ${
                                                                activePageIndex >=
                                                                totalModules - 1
                                                                    ? "disabled"
                                                                    : ""
                                                            }`}
                                                        >
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    activePageIndex >=
                                                                    totalModules -
                                                                        1
                                                                }
                                                                className="page-link border-2 border-dark text-dark fw-bold rounded-0 ms-1"
                                                                onClick={() =>
                                                                    handleDebouncedPaginate(
                                                                        1,
                                                                    )
                                                                }
                                                            >
                                                                NEXT &raquo;
                                                            </button>
                                                        </li>
                                                    </ul>
                                                </nav>
                                            </div>
                                        )}
                                    </section>
                                ))}
                            </div>
                        )}

                        <footer className="mt-4 mb-2 pt-3 border-top border-2 border-dark d-flex justify-content-between align-items-center small text-dark fw-semibold">
                            <span> HFJLSJI Help Center...</span>
                            <span>
                                &copy; {new Date().getFullYear()} SmartEnroll.v2
                                System
                            </span>
                        </footer>
                    </div>
                </div>
            </div>

            <Loading
                show={isLoggingOut || transitionLoading}
                message={isLoggingOut ? "SIGNING OUT..." : loadingMessage}
            />

            {showUserMenu && (
                <TermsModal
                    show={showTerms}
                    handleClose={() => setShowTerms(false)}
                />
            )}
        </div>
    );
}
