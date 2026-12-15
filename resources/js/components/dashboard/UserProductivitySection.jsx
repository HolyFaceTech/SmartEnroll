import React from "react";
import { Link } from "react-router-dom";

const ROLE_BADGE_STYLE = {
    admin: { bg: "#2D3436", color: "#F4D03F" },
    head: { bg: "#3F9AAE", color: "#FFFFFF" },
    staff: { bg: "#F4D03F", color: "#000000" },
};

const formatDateTime = (iso) => {
    if (!iso) return "N/A";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "N/A";
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
    }).format(dt);
};

export default function UserProductivitySection({
    management,
    role = "",
    dateRange,
}) {
    if (!management) return null;

    const audit = management.user_audit || {
        scope: "head_and_staff",
        total: 0,
        active: 0,
        inactive: 0,
        unverified: 0,
        by_role: {},
    };
    const productivity = (management.staff_productivity || []).slice(0, 5);
    const byRole = audit.by_role || {};

    return (
        <section
            className="mb-4"
            aria-label="User Accounts Audit and Staff Productivity"
        >
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h5 className="fw-bold font-monospace text-uppercase mb-0 text-dark">
                    <i className="bi bi-people-fill me-2 text-retro-primary"></i>
                    Personnel Audit &amp; Productivity
                </h5>
                <span className="badge rounded-0 border border-2 border-dark bg-dark text-warning font-monospace btn-action-retro">
                    {audit.scope === "all"
                        ? "ALL ROLES SCOPE"
                        : "HEAD & STAFF SCOPE"}
                </span>
            </div>

            <div className="row g-4">
                <div className="col-12 col-lg-5">
                    <div className="card-retro bg-white h-100 d-flex flex-column">
                        <div
                            className="card-header bg-white py-3 px-3 d-flex justify-content-between align-items-center"
                            style={{ borderBottom: "2px solid black" }}
                        >
                            <span className="fw-bold font-monospace text-uppercase small">
                                <i className="bi bi-shield-lock-fill me-2 text-retro-primary"></i>
                                User Accounts Health
                            </span>
                            <Link
                                type="button"
                                to={`/${role}/users`}
                                className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                                style={{ color: "#3F9AAE" }}
                            >
                                MANAGE &rarr;
                            </Link>
                        </div>

                        <div className="card-body p-3 d-flex flex-column justify-content-between">
                            <div className="row g-2 mb-3">
                                <div className="col-6">
                                    <div className="p-3 border border-2 border-dark bg-light h-100">
                                        <div className="small fw-bold font-monospace text-muted text-uppercase">
                                            Total Accounts
                                        </div>
                                        <div className="fs-3 fw-900 font-monospace text-dark">
                                            {audit.total.toLocaleString()}
                                        </div>
                                    </div>
                                </div>
                                <div className="col-6">
                                    <div
                                        className="p-3 border border-2 border-dark h-100"
                                        style={{ backgroundColor: "#e6f9f3" }}
                                    >
                                        <div className="small fw-bold font-monospace text-muted text-uppercase">
                                            Active
                                        </div>
                                        <div className="fs-3 fw-900 font-monospace text-dark">
                                            {audit.active.toLocaleString()}
                                        </div>
                                    </div>
                                </div>
                                <div className="col-6">
                                    <div
                                        className="p-3 border border-2 border-dark h-100"
                                        style={{ backgroundColor: "#ffe5df" }}
                                    >
                                        <div className="small fw-bold font-monospace text-muted text-uppercase">
                                            Inactive
                                        </div>
                                        <div className="fs-3 fw-900 font-monospace text-dark">
                                            {audit.inactive.toLocaleString()}
                                        </div>
                                    </div>
                                </div>
                                <div className="col-6">
                                    <div
                                        className="p-3 border border-2 border-dark h-100"
                                        style={{ backgroundColor: "#fff8db" }}
                                    >
                                        <div className="small fw-bold font-monospace text-muted text-uppercase">
                                            Unverified Email
                                        </div>
                                        <div className="fs-3 fw-900 font-monospace text-dark">
                                            {audit.unverified.toLocaleString()}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-2 border-top border-dark">
                                <div className="small fw-bold font-monospace text-uppercase text-muted mb-2">
                                    Accounts by Role
                                </div>
                                <div className="d-flex flex-wrap gap-2">
                                    {Object.entries(byRole).map(
                                        ([roleKey, count]) => {
                                            const style = ROLE_BADGE_STYLE[
                                                roleKey
                                            ] || {
                                                bg: "#6c757d",
                                                color: "#fff",
                                            };
                                            return (
                                                <span
                                                    key={roleKey}
                                                    className="badge rounded-0 border border-2 border-dark px-3 py-2 font-monospace btn-action-retro"
                                                    style={{
                                                        backgroundColor:
                                                            style.bg,
                                                        color: style.color,
                                                        fontSize: "0.75rem",
                                                    }}
                                                >
                                                    {roleKey.toUpperCase()}:{" "}
                                                    {Number(
                                                        count || 0,
                                                    ).toLocaleString()}
                                                </span>
                                            );
                                        },
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-12 col-lg-7">
                    <div className="card-retro bg-white h-100 d-flex flex-column">
                        <div
                            className="card-header bg-white py-3 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2"
                            style={{ borderBottom: "2px solid black" }}
                        >
                            <span className="fw-bold font-monospace text-uppercase small">
                                <i className="bi bi-trophy-fill me-2 text-warning"></i>
                                Top 5 Personnel Activity
                            </span>
                            <span className="badge rounded-0 border border-dark bg-light text-dark font-monospace btn-action-retro">
                                {dateRange?.start_date} to {dateRange?.end_date}
                            </span>
                        </div>

                        <div className="card-body p-0 flex-grow-1">
                            {productivity.length > 0 ? (
                                <div className="table-responsive">
                                    <table className="table table-hover align-middle mb-0 text-nowrap">
                                        <thead
                                            style={{
                                                backgroundColor:
                                                    "var(--color-secondary)",
                                                borderBottom: "2px solid black",
                                            }}
                                        >
                                            <tr className="text-uppercase small fw-bold font-monospace">
                                                <th className="ps-3 py-2 text-dark">
                                                    Personnel
                                                </th>
                                                <th className="py-2 text-center text-dark">
                                                    Creates
                                                </th>
                                                <th className="py-2 text-center text-dark">
                                                    Updates
                                                </th>
                                                <th className="py-2 text-center text-dark">
                                                    Exports
                                                </th>
                                                <th className="py-2 text-center text-dark">
                                                    Deletes
                                                </th>
                                                <th className="py-2 text-center text-dark">
                                                    Total
                                                </th>
                                                <th className="pe-3 py-2 text-end text-dark">
                                                    Last Active
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="font-monospace small">
                                            {productivity.map((member) => {
                                                const roleStyle =
                                                    ROLE_BADGE_STYLE[
                                                        member.role
                                                    ] || {
                                                        bg: "#6c757d",
                                                        color: "#fff",
                                                    };
                                                return (
                                                    <tr
                                                        key={member.user_id}
                                                        style={{
                                                            borderBottom:
                                                                "1px solid #000",
                                                        }}
                                                    >
                                                        <td
                                                            className="ps-3 py-2"
                                                            style={{
                                                                maxWidth:
                                                                    "190px",
                                                            }}
                                                        >
                                                            <div
                                                                className="fw-bold text-dark text-truncate"
                                                                title={
                                                                    member.full_name
                                                                }
                                                            >
                                                                {
                                                                    member.full_name
                                                                }
                                                            </div>
                                                            <span
                                                                className="badge rounded-0 border border-dark mt-1 btn-action-retro"
                                                                style={{
                                                                    backgroundColor:
                                                                        roleStyle.bg,
                                                                    color: roleStyle.color,
                                                                    fontSize:
                                                                        "0.65rem",
                                                                }}
                                                            >
                                                                {String(
                                                                    member.role ||
                                                                        "",
                                                                ).toUpperCase()}
                                                            </span>
                                                        </td>
                                                        <td className="py-2 text-center fw-bold">
                                                            {member.creates}
                                                        </td>
                                                        <td className="py-2 text-center fw-bold">
                                                            {member.updates}
                                                        </td>
                                                        <td className="py-2 text-center fw-bold">
                                                            {member.exports}
                                                        </td>
                                                        <td
                                                            className={`py-2 text-center fw-bold ${
                                                                (member.deletes ??
                                                                    0) > 0
                                                                    ? "text-danger"
                                                                    : ""
                                                            }`}
                                                        >
                                                            {member.deletes ??
                                                                0}
                                                        </td>
                                                        <td className="py-2 text-center">
                                                            <span className="badge rounded-0 border border-dark bg-dark text-warning px-2 py-1 btn-action-retro">
                                                                {
                                                                    member.total_actions
                                                                }
                                                            </span>
                                                        </td>
                                                        <td className="pe-3 py-2 text-end fw-semibold text-success">
                                                            {formatDateTime(
                                                                member.last_activity_at,
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="d-flex flex-column align-items-center justify-content-center py-5 px-3 text-center">
                                    <i
                                        className="bi bi-activity text-muted mb-2"
                                        style={{ fontSize: "2.3rem" }}
                                    ></i>
                                    <p className="small fw-bold font-monospace text-muted mb-0">
                                        No logged personnel actions within this
                                        date range.
                                    </p>
                                </div>
                            )}
                        </div>

                        <div
                            className="card-footer bg-white py-2 px-3 d-flex justify-content-end"
                            style={{ borderTop: "2px solid black" }}
                        >
                            <Link
                                type="button"
                                to={`/${role}/reports`}
                                className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                                style={{ color: "#3F9AAE" }}
                            >
                                FULL PRODUCTIVITY REPORT &rarr;
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
