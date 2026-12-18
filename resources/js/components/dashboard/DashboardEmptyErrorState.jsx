import React from "react";

function DashboardNoticeCard({
    iconClass,
    iconColorClass = "text-muted",
    title,
    description,
    actionLabel,
    actionIconClass,
    onAction,
}) {
    return (
        <div
            className="card-retro p-4 mb-4 text-center fade-in"
            style={{ backgroundColor: "#fffdf7" }}
        >
            <i
                className={`bi ${iconClass} ${iconColorClass} d-block mb-2`}
                style={{ fontSize: "2.8rem" }}
            ></i>
            <h6 className="fw-bold font-monospace text-uppercase text-dark mb-1">
                {title}
            </h6>
            <p className="small text-muted font-monospace mb-3">
                {description}
            </p>
            {onAction && actionLabel && (
                <button
                    type="button"
                    onClick={onAction}
                    className="btn btn-sm btn-dark btn-press-retro font-monospace fw-bold px-3 py-2"
                    title={actionLabel}
                >
                    {actionIconClass && (
                        <i className={`bi ${actionIconClass} me-1`}></i>
                    )}
                    {actionLabel}
                </button>
            )}
        </div>
    );
}

export function DashboardErrorBanner({ message, onRetry }) {
    return (
        <DashboardNoticeCard
            iconClass="bi-exclamation-octagon-fill"
            iconColorClass="text-retro-danger"
            title="UNABLE TO LOAD DASHBOARD DATA"
            description={
                message ||
                "A server or network error occurred while fetching analytics. Please try again."
            }
            actionLabel="RETRY"
            actionIconClass="bi-arrow-clockwise"
            onAction={onRetry}
        />
    );
}

export function DashboardEmptyNotice({ schoolYear, onResetFilters }) {
    return (
        <DashboardNoticeCard
            iconClass="bi-folder-x"
            iconColorClass="text-muted"
            title={`NO STUDENT RECORDS FOR SELECTED SCOPE (${schoolYear || "N/A"})`}
            description="All counters are safely set to zero. Try choosing another school year, term, or clearing filters."
            actionLabel="RESET FILTERS"
            actionIconClass="bi-arrow-counterclockwise"
            onAction={onResetFilters}
        />
    );
}
