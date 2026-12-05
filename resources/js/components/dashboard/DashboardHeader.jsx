import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const WINDOW_STYLES = {
    open: {
        label: "ENROLLMENT OPEN",
        bg: "#00b894",
        color: "#000000",
        icon: "bi-door-open-fill",
    },
    upcoming: {
        label: "UPCOMING",
        bg: "#F4D03F",
        color: "#000000",
        icon: "bi-calendar-event-fill",
    },
    closed: {
        label: "ENROLLMENT CLOSED",
        bg: "#F96E5B",
        color: "#FFFFFF",
        icon: "bi-door-closed-fill",
    },
    unconfigured: {
        label: "NO SCHEDULE SET",
        bg: "#6c757d",
        color: "#FFFFFF",
        icon: "bi-calendar-x-fill",
    },
};

const formatReadableDate = (ymd) => {
    if (!ymd) return "";
    const parts = String(ymd).split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return ymd;
    const [year, month, day] = parts;
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(new Date(year, month - 1, day));
};

const formatSyncedTime = (iso) => {
    if (!iso) return null;
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return null;
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Manila",
    }).format(dt);
};

function LiveClockBadge({ generatedAt, isRefreshing, onRefresh }) {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timer = setInterval(() => {
            setNow(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    const dateLabel = new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila",
    }).format(now);

    const timeLabel = new Intl.DateTimeFormat("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        timeZone: "Asia/Manila",
    }).format(now);

    const syncedLabel = formatSyncedTime(generatedAt);
    const tooltipText = syncedLabel
        ? `Last updated: ${syncedLabel}${onRefresh ? " • Click to sync" : ""}`
        : "Philippine Standard Time";

    return (
        <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing || !onRefresh}
            title={tooltipText}
            aria-label={tooltipText}
            className="badge bg-dark text-warning rounded-0 border border-dark px-2 py-1 font-monospace btn-action-retro d-inline-flex align-items-center gap-2"
            style={{
                fontSize: "1rem",
                fontVariantNumeric: "tabular-nums",
            }}
        >
            <i
                className={`bi ${
                    isRefreshing
                        ? "bi-arrow-clockwise toga-spin"
                        : "bi-clock-fill"
                }`}
            ></i>
            <span className="text-white text-uppercase">{dateLabel}</span>
            <span className="text-secondary">|</span>
            <span>{timeLabel}</span>
        </button>
    );
}

export default function DashboardHeader({
    title = "Analytics Dashboard",
    enrollmentWindow = null,
    generatedAt = null,
    isRefreshing = false,
    canManageSettings = false,
    onRefresh,
}) {
    const winState = enrollmentWindow?.state || "unconfigured";
    const winStyle = WINDOW_STYLES[winState] || WINDOW_STYLES.unconfigured;

    const countdownText = (() => {
        if (!enrollmentWindow?.is_configured) return null;
        const days = Number(enrollmentWindow.days_remaining || 0);
        if (winState === "open") {
            if (days === 0) return "ENDS TODAY";
            return `${days} ${days === 1 ? "DAY" : "DAYS"} LEFT`;
        }
        if (winState === "upcoming") {
            return `STARTS IN ${days} ${days === 1 ? "DAY" : "DAYS"}`;
        }
        return "ENDED";
    })();

    return (
        <div
            className="d-flex flex-wrap justify-content-between align-items-start align-items-md-center gap-3 mb-4 pb-3"
            style={{ borderBottom: "2px solid black" }}
        >
            <div>
                <div className="d-flex align-items-center gap-2 mb-2">
                    <h2
                        className="fw-bold mb-0 font-monospace text-uppercase text-dark"
                        style={{ textShadow: "2px 2px 0 #fff" }}
                    >
                        {title}
                    </h2>

                    {canManageSettings && (
                        <Link
                            to="/head/settings"
                            title="Edit Enrollment Schedule"
                            aria-label="Edit Enrollment Schedule"
                            className="bg-warning text-dark rounded-circle border border-2 border-dark p-0 font-monospace btn-action-retro text-decoration-none d-inline-flex align-items-center justify-content-center flex-shrink-0"
                            style={{
                                width: "34px",
                                height: "34px",
                                boxShadow: "2px 2px 0 #000",
                            }}
                        >
                            <i className="bi bi-gear-fill"></i>
                        </Link>
                    )}
                </div>

                <div className="d-flex flex-wrap align-items-center gap-2">
                    <span
                        className="badge rounded-0 border border-dark px-2 py-1 font-monospace btn-action-retro d-inline-flex align-items-center gap-1"
                        style={{
                            backgroundColor: winStyle.bg,
                            color: winStyle.color,
                            fontSize: "0.75rem",
                        }}
                    >
                        {winState === "open" ? (
                            <span
                                className="rounded-circle border border-dark blink-animation flex-shrink-0"
                                style={{
                                    width: "7px",
                                    height: "7px",
                                    backgroundColor: "#000000",
                                }}
                            />
                        ) : (
                            <i className={`bi ${winStyle.icon}`}></i>
                        )}
                        <span>{winStyle.label}</span>
                    </span>

                    {enrollmentWindow?.is_configured && (
                        <span
                            className="badge bg-white text-dark rounded-0 border border-dark px-2 py-1 font-monospace btn-action-retro d-inline-flex align-items-center gap-1"
                            style={{ fontSize: "0.75rem" }}
                        >
                            <i className="bi bi-calendar-range-fill text-retro-primary"></i>
                            :
                            <span>
                                {formatReadableDate(
                                    enrollmentWindow.start_date,
                                )}
                                {" – "}
                                {formatReadableDate(enrollmentWindow.end_date)}
                            </span>
                        </span>
                    )}

                    {countdownText && (
                        <span
                            className="badge bg-dark text-warning rounded-0 border border-dark px-2 py-1 font-monospace btn-action-retro d-inline-flex align-items-center gap-1"
                            style={{ fontSize: "0.75rem" }}
                        >
                            <span>{countdownText}</span>
                        </span>
                    )}
                </div>
            </div>

            <div className="ms-md-auto">
                <LiveClockBadge
                    generatedAt={generatedAt}
                    isRefreshing={isRefreshing}
                    onRefresh={onRefresh}
                />
            </div>
        </div>
    );
}
