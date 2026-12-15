import React from "react";
import { Link } from "react-router-dom";

const MAX_ITEMS = 6;

const ACTION_BADGE_MAP = {
    logout: "bg-danger text-white",
    delete: "bg-danger text-white",
    bulk_delete: "bg-danger text-white",
    force_delete: "bg-danger text-white",
    export_pdf: "bg-danger text-white",
    login: "bg-primary text-white",
    forgot_password: "bg-warning text-dark",
    update: "bg-warning text-dark",
    maintenance: "bg-warning text-dark",
    reset_password: "bg-info text-dark",
    create: "bg-info text-dark",
    download: "bg-info text-dark",
    export_zip: "bg-info text-dark",
    verify_email: "bg-success text-white",
    resend_verification: "bg-success text-white",
    restore: "bg-success text-white",
    import_csv: "bg-success text-white",
    export_csv: "bg-success text-white",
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

export default function RecentActivityFeed({ activities = [], role = "" }) {
    const isAdmin = role === "admin";
    const items = (activities || []).slice(0, MAX_ITEMS);

    return (
        <div className="card-retro bg-white h-100 d-flex flex-column">
            <div
                className="card-header bg-white py-3 px-3 d-flex justify-content-between align-items-center flex-wrap gap-2"
                style={{ borderBottom: "2px solid black" }}
            >
                <span className="fw-bold font-monospace text-uppercase small">
                    <i className="bi bi-clock-history me-2 text-retro-primary"></i>
                    {isAdmin
                        ? "Global System Audit Feed"
                        : "Your Recent Activity"}
                </span>
                <span className="badge rounded-0 border border-dark bg-dark text-warning font-monospace btn-action-retro">
                    LAST {items.length}
                </span>
            </div>

            <div className="card-body p-0 flex-grow-1">
                {items.length > 0 ? (
                    <div className="list-group list-group-flush">
                        {items.map((item) => {
                            const actionKey = String(
                                item.action || "",
                            ).toLowerCase();
                            const badgeClass =
                                ACTION_BADGE_MAP[actionKey] ||
                                "bg-secondary text-white";

                            return (
                                <div
                                    key={item.id}
                                    className="list-group-item px-3 py-2 font-monospace"
                                    style={{ borderBottom: "1px solid #000" }}
                                >
                                    <div className="d-flex justify-content-between align-items-center gap-2 mb-1">
                                        <div className="d-flex align-items-center gap-2 min-w-0">
                                            <span
                                                className={`badge rounded-0 border border-dark flex-shrink-0 btn-action-retro ${badgeClass}`}
                                                style={{ fontSize: "0.66rem" }}
                                            >
                                                {String(
                                                    item.action || "ACTION",
                                                ).toUpperCase()}
                                            </span>
                                            {isAdmin && (
                                                <span
                                                    className="small fw-bold text-dark text-truncate"
                                                    title={`${item.user_full_name} (${item.user_role})`}
                                                >
                                                    {item.user_full_name}
                                                </span>
                                            )}
                                        </div>
                                        <span
                                            className="text-primary fw-semibold flex-shrink-0"
                                            style={{ fontSize: "0.7rem" }}
                                        >
                                            {formatDateTime(item.created_at)}
                                        </span>
                                    </div>
                                    <div
                                        className="small text-muted text-truncate fst-italic"
                                        title={item.description}
                                    >
                                        {item.description}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="text-center py-5 px-3">
                        <i
                            className="bi bi-journal-x text-muted mb-2 d-block"
                            style={{ fontSize: "2.3rem" }}
                        ></i>
                        <p className="small fw-bold font-monospace text-muted mb-0">
                            No recent activity logs recorded yet.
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
                    to={`/${role}/activity-logs`}
                    className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                    style={{ color: "#3F9AAE" }}
                >
                    VIEW ALL ACTIVITY LOGS &rarr;
                </Link>
            </div>
        </div>
    );
}
