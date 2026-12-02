import React, { useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";

const PAGE_SIZE = 3;
const DURATION_PER_STATUS_MS = 60 * 60 * 1000;
const AUTO_CHECK_INTERVAL_MS = 60 * 1000;

const DEFAULT_PAGINATION = {
    current_page: 1,
    last_page: 1,
    per_page: PAGE_SIZE,
    total: 0,
    has_more: false,
};

const formatRemaining = (ms) => {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSeconds / 3600)
        .toString()
        .padStart(2, "0");
    const m = Math.floor((totalSeconds % 3600) / 60)
        .toString()
        .padStart(2, "0");
    const s = (totalSeconds % 60).toString().padStart(2, "0");
    return `${h}:${m}:${s}`;
};

const clearNonAdminSession = () => {
    const rawUser =
        localStorage.getItem("user") || sessionStorage.getItem("user");
    let isAdmin = false;

    if (rawUser) {
        try {
            isAdmin = JSON.parse(rawUser)?.role === "admin";
        } catch {
            isAdmin = false;
        }
    }

    if (!isAdmin) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");
    }
};

export default function Maintenance() {
    const [initialLoading, setInitialLoading] = useState(true);
    const [isPageLoading, setIsPageLoading] = useState(false);

    const [statuses, setStatuses] = useState([]);
    const [pagination, setPagination] = useState(DEFAULT_PAGINATION);
    const [currentPage, setCurrentPage] = useState(1);

    const [effectiveStartedAt, setEffectiveStartedAt] = useState(null);
    const [now, setNow] = useState(() => Date.now());

    const currentPageRef = useRef(1);

    const syncTimerFromServer = useCallback((elapsedMs) => {
        const safeElapsed = Math.max(0, Number(elapsedMs) || 0);
        const clientNow = Date.now();
        setEffectiveStartedAt(clientNow - safeElapsed);
        setNow(clientNow);
    }, []);

    const fetchMaintenancePage = useCallback(
        async (page, { silent = false } = {}) => {
            if (!silent) {
                setIsPageLoading(true);
            }

            try {
                const res = await axios.get("/api/public/maintenance-status", {
                    params: { page, per_page: PAGE_SIZE, t: Date.now() },
                });

                if (!res.data?.is_enabled) {
                    window.location.href = "/";
                    return;
                }

                clearNonAdminSession();

                const list = Array.isArray(res.data.statuses)
                    ? res.data.statuses
                    : [];
                const pageMeta = res.data.pagination || {
                    ...DEFAULT_PAGINATION,
                    current_page: page,
                    total: list.length,
                };

                if (
                    pageMeta.last_page > 0 &&
                    page > pageMeta.last_page &&
                    page !== 1
                ) {
                    currentPageRef.current = pageMeta.last_page;
                    setCurrentPage(pageMeta.last_page);
                    return;
                }

                setStatuses(list);
                setPagination(pageMeta);
                syncTimerFromServer(res.data.elapsed_ms);
            } catch (error) {
                if (!silent) {
                    Toast.fire({
                        icon: "error",
                        title:
                            error.response?.data?.message ||
                            "Unable to fetch maintenance details.",
                    });
                }
            } finally {
                setInitialLoading(false);
                if (!silent) {
                    setIsPageLoading(false);
                }
            }
        },
        [syncTimerFromServer],
    );

    useEffect(() => {
        currentPageRef.current = currentPage;
        fetchMaintenancePage(currentPage, { silent: initialLoading });
    }, [currentPage, fetchMaintenancePage]);

    useEffect(() => {
        const autoCheckInterval = setInterval(() => {
            fetchMaintenancePage(currentPageRef.current, { silent: true });
        }, AUTO_CHECK_INTERVAL_MS);

        return () => clearInterval(autoCheckInterval);
    }, [fetchMaintenancePage]);

    const totalCount = Math.max(pagination.total || 0, statuses.length);
    const elapsedMs =
        effectiveStartedAt !== null ? Math.max(0, now - effectiveStartedAt) : 0;
    const activeIndex =
        totalCount > 0 && effectiveStartedAt !== null
            ? Math.min(
                  Math.floor(elapsedMs / DURATION_PER_STATUS_MS),
                  totalCount,
              )
            : 0;
    const allStepsSimulated =
        totalCount === 0 ||
        (effectiveStartedAt !== null && activeIndex >= totalCount);

    const currentStepElapsedMs = allStepsSimulated
        ? DURATION_PER_STATUS_MS
        : elapsedMs % DURATION_PER_STATUS_MS;
    const stepProgress = allStepsSimulated
        ? 100
        : Math.min(
              99,
              Math.floor((currentStepElapsedMs / DURATION_PER_STATUS_MS) * 100),
          );
    const remainingMs = allStepsSimulated
        ? 0
        : Math.max(0, DURATION_PER_STATUS_MS - currentStepElapsedMs);

    const activeStatusPage = Math.floor(activeIndex / PAGE_SIZE) + 1;
    const isActiveOnAnotherPage =
        !allStepsSimulated &&
        pagination.last_page > 1 &&
        activeStatusPage !== pagination.current_page;

    const fromItem =
        totalCount > 0 ? (pagination.current_page - 1) * PAGE_SIZE + 1 : 0;
    const toItem = Math.min(
        (pagination.current_page - 1) * PAGE_SIZE + statuses.length,
        totalCount,
    );

    useEffect(() => {
        if (
            initialLoading ||
            totalCount === 0 ||
            effectiveStartedAt === null ||
            allStepsSimulated
        ) {
            return;
        }

        const interval = setInterval(() => {
            setNow(Date.now());
        }, 1000);

        return () => clearInterval(interval);
    }, [initialLoading, totalCount, effectiveStartedAt, allStepsSimulated]);

    const handlePrevPage = () => {
        if (currentPage > 1 && !isPageLoading) {
            setCurrentPage((prev) => prev - 1);
        }
    };

    const handleNextPage = () => {
        if (currentPage < pagination.last_page && !isPageLoading) {
            setCurrentPage((prev) => prev + 1);
        }
    };

    return (
        <>
            <Loading
                show={initialLoading}
                message="CHECKING SYSTEM STATUS..."
            />

            <div className="container-fluid p-0">
                <div className="row g-0 min-vh-100">
                    <div
                        className="col-12 col-lg-5 d-flex flex-column justify-content-center align-items-center p-4 p-lg-5 border-bottom border-lg-bottom-0 border-lg-end border-3 border-dark"
                        style={{
                            backgroundColor: "var(--color-primary)",
                            backgroundImage: `
                                linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px),
                                linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px)
                            `,
                            backgroundSize: "20px 20px",
                        }}
                    >
                        <div className="d-flex align-items-center gap-3 mb-3">
                            <div
                                className="bg-white p-1 border border-2 border-dark rounded-circle d-flex align-items-center justify-content-center"
                                style={{
                                    width: "64px",
                                    height: "64px",
                                    boxShadow: "3px 3px 0 #000",
                                }}
                            >
                                <img
                                    src="/images/logo.png"
                                    alt="SmartEnroll Logo"
                                    style={{ width: "100%", height: "auto" }}
                                />
                            </div>
                            <div>
                                <h1
                                    className="fw-bold mb-0 text-white text-uppercase font-monospace"
                                    style={{
                                        textShadow: "3px 3px 0 #000",
                                        letterSpacing: "1px",
                                    }}
                                >
                                    SMARTENROLL
                                </h1>
                                <span
                                    className="opacity-100 fw-normal lh-1"
                                    style={{
                                        fontSize: "1.20rem",
                                        letterSpacing: "2.3px",
                                        color: "#F4D03F",
                                    }}
                                >
                                    SYSTEM MAINTENANCE
                                </span>
                            </div>
                        </div>

                        <p className="font-monospace fw-bold text-white text-center mb-4 small px-3">
                            We are currently upgrading SmartEnroll to serve you
                            better. Thank you for your patience.
                        </p>

                        <img
                            src="/images/maintenance.svg"
                            alt="System Maintenance Illustration"
                            className="img-fluid fade-in my-2"
                            style={{
                                maxWidth: "78%",
                                maxHeight: "340px",
                                filter: "drop-shadow(4px 4px 0 #000)",
                            }}
                        />

                        <p className="mt-4 mb-0 font-monospace small text-white opacity-75">
                            &copy; {new Date().getFullYear()} SmartEnroll.v2
                            System
                        </p>
                    </div>

                    <div
                        className="col-12 col-lg-7 d-flex flex-column justify-content-center align-items-center p-4 p-lg-5"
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
                            className="card-retro bg-white p-4 w-100 fade-in"
                            style={{
                                maxWidth: "720px",
                                border: "3px solid #000",
                            }}
                        >
                            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 border-bottom border-2 border-dark pb-3 mb-3">
                                <div className="d-flex align-items-center gap-2">
                                    <span className="p-2 bg-danger border border-2 border-dark rounded-circle blink-animation"></span>
                                    <div>
                                        <h4 className="fw-bold font-monospace text-uppercase text-dark mb-0">
                                            SCHEDULED UPDATES
                                        </h4>
                                        <small className="font-monospace text-muted">
                                            Maintenance Progress Overview
                                        </small>
                                    </div>
                                </div>

                                {totalCount > 0 && (
                                    <span className="badge bg-dark text-warning border border-dark rounded-0 font-monospace px-3 py-2 btn-action-retro">
                                        {Math.min(activeIndex, totalCount)} /{" "}
                                        {totalCount} DONE
                                    </span>
                                )}
                            </div>

                            {isActiveOnAnotherPage && (
                                <div
                                    className="px-3 py-2 mb-3 border border-2 border-dark font-monospace small d-flex justify-content-between align-items-center flex-wrap gap-2"
                                    style={{ backgroundColor: "#fcfbf4" }}
                                >
                                    <span>
                                        <i className="bi bi-gear-fill text-retro-primary me-2 toga-spin"></i>
                                        Currently processing{" "}
                                        <strong>
                                            Update #{activeIndex + 1}
                                        </strong>{" "}
                                        (Page {activeStatusPage})
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setCurrentPage(activeStatusPage)
                                        }
                                        className="btn btn-sm btn-warning border border-dark rounded-0 fw-bold font-monospace py-0 px-2"
                                        disabled={isPageLoading}
                                    >
                                        VIEW PAGE {activeStatusPage}
                                    </button>
                                </div>
                            )}

                            {statuses.length > 0 && (
                                <div
                                    className="d-flex flex-column gap-3 mb-3"
                                    style={{
                                        opacity: isPageLoading ? 0.55 : 1,
                                        transition: "opacity 0.2s ease",
                                    }}
                                >
                                    {statuses.map((item, idx) => {
                                        const globalIndex =
                                            (pagination.current_page - 1) *
                                                PAGE_SIZE +
                                            idx;
                                        const isDone =
                                            globalIndex < activeIndex;
                                        const isCurrent =
                                            !allStepsSimulated &&
                                            globalIndex === activeIndex;
                                        const progressValue = isDone
                                            ? 100
                                            : isCurrent
                                              ? stepProgress
                                              : 0;

                                        return (
                                            <div
                                                key={item.id}
                                                className="p-3 border border-2 border-dark"
                                                style={{
                                                    backgroundColor: isCurrent
                                                        ? "#fffef7"
                                                        : "#ffffff",
                                                    boxShadow: isCurrent
                                                        ? "3px 3px 0 #000"
                                                        : "none",
                                                    opacity:
                                                        !isDone && !isCurrent
                                                            ? 0.65
                                                            : 1,
                                                    transition: "all 0.2s ease",
                                                }}
                                            >
                                                <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-1">
                                                    <div className="d-flex align-items-center gap-2">
                                                        {isDone ? (
                                                            <i className="bi bi-check-circle-fill text-success fs-5"></i>
                                                        ) : isCurrent ? (
                                                            <i className="bi bi-gear-fill text-retro-primary fs-5 toga-spin"></i>
                                                        ) : (
                                                            <i className="bi bi-clock-history text-muted fs-5"></i>
                                                        )}
                                                        <span className="fw-bold font-monospace text-uppercase text-dark small">
                                                            #{globalIndex + 1}{" "}
                                                            {item.name}
                                                        </span>
                                                    </div>

                                                    <span
                                                        className={`badge rounded-0 border border-dark font-monospace btn-action-retro ${
                                                            isDone
                                                                ? "bg-success text-white"
                                                                : isCurrent
                                                                  ? "bg-warning text-dark"
                                                                  : "bg-light text-muted"
                                                        }`}
                                                    >
                                                        {isDone
                                                            ? "COMPLETED"
                                                            : isCurrent
                                                              ? `PROCESSING ${progressValue}% • ${formatRemaining(remainingMs)}`
                                                              : "QUEUED"}
                                                    </span>
                                                </div>

                                                {item.description && (
                                                    <p className="small text-muted font-monospace mb-2 ps-4">
                                                        {item.description}
                                                    </p>
                                                )}

                                                <div
                                                    className="progress border border-dark rounded-0"
                                                    style={{ height: "10px" }}
                                                >
                                                    <div
                                                        className={`progress-bar ${
                                                            isDone
                                                                ? "bg-success"
                                                                : isCurrent
                                                                  ? "progress-bar-striped progress-bar-animated bg-warning"
                                                                  : "bg-secondary"
                                                        }`}
                                                        role="progressbar"
                                                        style={{
                                                            width: `${progressValue}%`,
                                                            transition:
                                                                "width 0.5s linear",
                                                        }}
                                                        aria-valuenow={
                                                            progressValue
                                                        }
                                                        aria-valuemin="0"
                                                        aria-valuemax="100"
                                                    ></div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {pagination.last_page > 1 && (
                                <div
                                    className="py-3 d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2"
                                    style={{ borderTop: "2px solid black" }}
                                >
                                    <small className="text-muted font-monospace">
                                        Showing{" "}
                                        <strong>
                                            {totalCount > 0 ? fromItem : 0}
                                        </strong>{" "}
                                        to <strong>{toItem}</strong> of{" "}
                                        <strong>{totalCount}</strong> updates
                                    </small>

                                    <nav>
                                        <ul className="pagination pagination-sm mb-0">
                                            <li
                                                className={`page-item ${
                                                    currentPage <= 1 ||
                                                    isPageLoading
                                                        ? "disabled"
                                                        : ""
                                                }`}
                                            >
                                                <button
                                                    type="button"
                                                    className="page-link border-2 border-dark text-dark fw-bold rounded-0 me-1"
                                                    onClick={handlePrevPage}
                                                    disabled={
                                                        currentPage <= 1 ||
                                                        isPageLoading
                                                    }
                                                >
                                                    &laquo; PREV
                                                </button>
                                            </li>
                                            <li className="page-item disabled">
                                                <span className="page-link border-2 border-dark text-dark fw-bold rounded-0 mx-1 bg-warning">
                                                    PAGE{" "}
                                                    {pagination.current_page} OF{" "}
                                                    {pagination.last_page || 1}
                                                </span>
                                            </li>
                                            <li
                                                className={`page-item ${
                                                    currentPage >=
                                                        pagination.last_page ||
                                                    isPageLoading
                                                        ? "disabled"
                                                        : ""
                                                }`}
                                            >
                                                <button
                                                    type="button"
                                                    className="page-link border-2 border-dark text-dark fw-bold rounded-0 ms-1"
                                                    onClick={handleNextPage}
                                                    disabled={
                                                        currentPage >=
                                                            pagination.last_page ||
                                                        isPageLoading
                                                    }
                                                >
                                                    NEXT &raquo;
                                                </button>
                                            </li>
                                        </ul>
                                    </nav>
                                </div>
                            )}

                            {allStepsSimulated && (
                                <div
                                    className="p-3 mb-3 text-center border border-2 border-dark fade-in"
                                    style={{
                                        backgroundColor: "#FFE2AF",
                                        boxShadow: "3px 3px 0 #000",
                                    }}
                                >
                                    <div className="fw-bold font-monospace text-dark mb-1 d-flex align-items-center justify-content-center gap-2">
                                        <i className="bi bi-hourglass-split fs-5"></i>
                                        PLEASE WAIT...
                                    </div>
                                    <p className="small font-monospace text-dark mb-0">
                                        {totalCount > 0
                                            ? "All listed updates are being finalized. Please wait while the administrator restores system access."
                                            : "System maintenance is currently in progress. Please wait until the administrator restores access."}
                                    </p>
                                </div>
                            )}

                            <div className="text-center pt-2 border-top border-dark">
                                <small className="font-monospace text-muted d-inline-flex align-items-center gap-2">
                                    <i className="bi bi-arrow-repeat"></i>
                                    This page automatically refreshes every
                                    minute once maintenance is complete.
                                </small>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
