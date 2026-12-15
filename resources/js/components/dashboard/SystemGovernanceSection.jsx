import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const formatElapsed = (startedAtIso) => {
    if (!startedAtIso) return null;
    const startMs = new Date(startedAtIso).getTime();
    if (Number.isNaN(startMs)) return null;
    const totalSec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const MODULE_ICONS = {
    users: "bi-people-fill",
    students: "bi-mortarboard-fill",
    strands: "bi-diagram-3-fill",
    sections: "bi-grid-3x3-gap-fill",
    subjects: "bi-book-fill",
    requests: "bi-envelope-paper-fill",
    statuses: "bi-cpu-fill",
    activity_logs: "bi-clock-history",
};

export default function SystemGovernanceSection({ governance }) {
    if (!governance) return null;

    const maintenance = governance.maintenance || {
        is_enabled: false,
        started_at: null,
        processing_statuses_count: 0,
        done_statuses_count: 0,
        active_statuses: [],
    };
    const infra = governance.infrastructure || {
        active_sessions_total: 0,
        active_sessions_by_role: { admin: 0, head: 0, staff: 0 },
        pending_jobs_count: 0,
        failed_jobs_count: 0,
    };
    const recycleBin = governance.recycle_bin || {
        total_trashed: 0,
        modules: [],
    };

    const [elapsed, setElapsed] = useState(() =>
        maintenance.is_enabled ? formatElapsed(maintenance.started_at) : null,
    );

    useEffect(() => {
        if (!maintenance.is_enabled || !maintenance.started_at) {
            setElapsed(null);
            return;
        }
        setElapsed(formatElapsed(maintenance.started_at));
        const timer = setInterval(() => {
            setElapsed(formatElapsed(maintenance.started_at));
        }, 1000);
        return () => clearInterval(timer);
    }, [maintenance.is_enabled, maintenance.started_at]);

    const sessionsByRole = infra.active_sessions_by_role || {
        admin: 0,
        head: 0,
        staff: 0,
    };

    return (
        <section
            className="mb-4"
            aria-label="System Governance and Infrastructure"
        >
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h5 className="fw-bold font-monospace text-uppercase mb-0 text-dark">
                    <i className="bi bi-cpu-fill me-2 text-retro-danger"></i>
                    System Governance &amp; Health
                </h5>
                <span
                    className="badge rounded-0 border border-2 border-dark font-monospace btn-action-retro"
                    style={{ backgroundColor: "#F96E5B", color: "#FFFFFF" }}
                >
                    ADMIN ONLY
                </span>
            </div>

            <div className="row g-4">
                <div className="col-12 col-lg-6">
                    <div className="card-retro bg-white h-100 d-flex flex-column">
                        <div
                            className="card-header bg-white py-3 px-3 d-flex justify-content-between align-items-center flex-wrap gap-2"
                            style={{ borderBottom: "2px solid black" }}
                        >
                            <span className="fw-bold font-monospace text-uppercase small">
                                <i className="bi bi-hdd-rack-fill me-2 text-retro-primary"></i>
                                Maintenance &amp; Runtime Status
                            </span>
                            <Link
                                type="button"
                                to="/admin/system-status"
                                className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                                style={{ color: "#3F9AAE" }}
                            >
                                SYSTEM STATUS &rarr;
                            </Link>
                        </div>

                        <div className="card-body p-3 d-flex flex-column gap-3">
                            <div
                                className="p-3 border border-2 border-dark d-flex justify-content-between align-items-center flex-wrap gap-2"
                                style={{
                                    backgroundColor: maintenance.is_enabled
                                        ? "#ffe5df"
                                        : "#e6f9f3",
                                }}
                            >
                                <div>
                                    <div className="small fw-bold font-monospace text-uppercase text-muted">
                                        Maintenance Mode
                                    </div>
                                    <div className="fw-900 font-monospace fs-5 text-dark d-flex align-items-center gap-2">
                                        <i
                                            className={`bi ${
                                                maintenance.is_enabled
                                                    ? "bi-exclamation-triangle-fill text-danger"
                                                    : "bi-check-circle-fill text-success"
                                            }`}
                                        ></i>
                                        {maintenance.is_enabled
                                            ? "ENABLED (LOCKED)"
                                            : "SYSTEM ONLINE"}
                                    </div>
                                    {maintenance.is_enabled && elapsed && (
                                        <div className="small fw-bold font-monospace text-danger mt-1">
                                            Elapsed: {elapsed}
                                        </div>
                                    )}
                                </div>

                                <div className="text-end font-monospace small">
                                    <span className="badge rounded-0 border border-dark bg-warning text-dark d-block mb-1 btn-action-retro">
                                        {maintenance.processing_statuses_count}{" "}
                                        PROCESSING
                                    </span>
                                    <span className="badge rounded-0 border border-dark bg-light text-dark d-block btn-action-retro">
                                        {maintenance.done_statuses_count}{" "}
                                        RESOLVED
                                    </span>
                                </div>
                            </div>

                            <div className="row g-2">
                                <div className="col-6">
                                    <div className="p-3 border border-2 border-dark bg-light h-100">
                                        <div className="small fw-bold font-monospace text-muted text-uppercase">
                                            Active Tokens
                                        </div>
                                        <div className="fs-4 fw-900 font-monospace text-dark mb-1">
                                            {infra.active_sessions_total.toLocaleString()}
                                        </div>
                                        <div
                                            className="font-monospace"
                                            style={{ fontSize: "0.7rem" }}
                                        >
                                            A:{sessionsByRole.admin} • H:
                                            {sessionsByRole.head} • S:
                                            {sessionsByRole.staff}
                                        </div>
                                    </div>
                                </div>

                                <div className="col-6">
                                    <div
                                        className="p-3 border border-2 border-dark h-100"
                                        style={{
                                            backgroundColor:
                                                infra.failed_jobs_count > 0
                                                    ? "#ffe5df"
                                                    : "#f8f9fa",
                                        }}
                                    >
                                        <div className="small fw-bold font-monospace text-muted text-uppercase">
                                            Email / Queue Jobs
                                        </div>
                                        <div className="fs-4 fw-900 font-monospace text-dark mb-1">
                                            {infra.pending_jobs_count.toLocaleString()}{" "}
                                            <span className="fs-6 text-muted">
                                                queued
                                            </span>
                                        </div>
                                        <div
                                            className={`font-monospace fw-bold ${
                                                infra.failed_jobs_count > 0
                                                    ? "text-danger"
                                                    : "text-success"
                                            }`}
                                            style={{ fontSize: "0.72rem" }}
                                        >
                                            {infra.failed_jobs_count > 0
                                                ? `${infra.failed_jobs_count} FAILED JOB(S)`
                                                : "0 FAILED JOBS"}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {(maintenance.active_statuses || []).length > 0 && (
                                <div className="pt-2 border-top border-dark">
                                    <div className="small fw-bold font-monospace text-uppercase text-muted mb-2">
                                        Active Maintenance Notices
                                    </div>
                                    <div className="d-flex flex-column gap-2">
                                        {maintenance.active_statuses.map(
                                            (st) => (
                                                <div
                                                    key={st.id}
                                                    className="p-2 border border-dark bg-retro-bg font-monospace small btn-action-retro"
                                                >
                                                    <div className="fw-bold text-dark">
                                                        <i className="bi bi-wrench-adjustable-circle-fill me-1"></i>
                                                        {st.name}
                                                    </div>
                                                    {st.description && (
                                                        <div className="text-muted text-truncate">
                                                            {st.description}
                                                        </div>
                                                    )}
                                                </div>
                                            ),
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="col-12 col-lg-6">
                    <div className="card-retro bg-white h-100 d-flex flex-column">
                        <div
                            className="card-header bg-white py-3 px-3 d-flex justify-content-between align-items-center flex-wrap gap-2"
                            style={{ borderBottom: "2px solid black" }}
                        >
                            <span className="fw-bold font-monospace text-uppercase small">
                                <i className="bi bi-trash-fill me-2 text-retro-danger"></i>
                                Recycle Bin Snapshot (
                                {(recycleBin.modules || []).length} Modules)
                            </span>
                            <span className="badge rounded-0 border border-dark bg-dark text-warning font-monospace btn-action-retro">
                                {recycleBin.total_trashed.toLocaleString()}{" "}
                                TRASHED
                            </span>
                        </div>

                        <div className="card-body p-3 flex-grow-1 d-flex flex-column">
                            <div
                                className="flex-grow-1"
                                style={{
                                    display: "grid",
                                    gridTemplateColumns:
                                        "repeat(2, minmax(0, 1fr))",
                                    gridAutoRows: "1fr",
                                    gap: "0.65rem",
                                }}
                            >
                                {(recycleBin.modules || []).map((mod) => {
                                    const hasItems = mod.count > 0;
                                    return (
                                        <div
                                            key={mod.key}
                                            className="p-3 border border-2 border-dark d-flex flex-column justify-content-between h-100"
                                            style={{
                                                backgroundColor: hasItems
                                                    ? "#fff8db"
                                                    : "#f8f9fa",
                                            }}
                                        >
                                            <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
                                                <i
                                                    className={`bi ${
                                                        MODULE_ICONS[mod.key] ||
                                                        "bi-folder"
                                                    } text-dark fs-4`}
                                                ></i>
                                                <span
                                                    className={`badge rounded-0 border border-dark font-monospace px-3 py-2 btn-action-retro ${
                                                        hasItems
                                                            ? "bg-danger text-white"
                                                            : "bg-white text-muted"
                                                    }`}
                                                >
                                                    {mod.count}
                                                </span>
                                            </div>
                                            <div
                                                className="fw-bold font-monospace text-dark text-truncate"
                                                style={{
                                                    fontSize: "0.82rem",
                                                }}
                                                title={mod.label}
                                            >
                                                {mod.label}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div
                            className="card-footer bg-white py-2 px-3 d-flex justify-content-between align-items-center"
                            style={{ borderTop: "2px solid black" }}
                        >
                            <small className="font-monospace text-muted fw-bold">
                                Real-time soft-deleted counts
                            </small>
                            <Link
                                type="button"
                                to="/admin/recycle-bin"
                                className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                                style={{ color: "#3F9AAE" }}
                            >
                                OPEN RECYCLE BIN &rarr;
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
