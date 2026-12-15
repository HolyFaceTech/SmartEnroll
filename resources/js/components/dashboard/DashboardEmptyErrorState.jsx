import React from "react";

export function DashboardErrorBanner({ message, onRetry }) {
    return (
        <div className="card-retro bg-white p-4 mb-4 border-2 border-dark fade-in">
            <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                <div className="d-flex align-items-center gap-3">
                    <div
                        className="d-flex align-items-center justify-content-center border border-2 border-dark text-white flex-shrink-0"
                        style={{
                            width: "48px",
                            height: "48px",
                            backgroundColor: "var(--color-danger)",
                            boxShadow: "3px 3px 0 #000",
                            borderRadius: "8px",
                        }}
                    >
                        <i className="bi bi-exclamation-octagon-fill fs-4"></i>
                    </div>
                    <div>
                        <h6 className="fw-bold font-monospace text-uppercase mb-1 text-dark">
                            UNABLE TO LOAD DASHBOARD DATA
                        </h6>
                        <p className="small text-muted mb-0 font-monospace">
                            {message ||
                                "A server or network error occurred while fetching analytics."}
                        </p>
                    </div>
                </div>
                {onRetry && (
                    <button
                        type="button"
                        onClick={onRetry}
                        className="btn btn-retro btn-press-retro px-4 py-2 font-monospace fw-bold flex-shrink-0"
                        title="Try Again"
                    >
                        <i className="bi bi-arrow-clockwise me-2"></i>
                        RETRY
                    </button>
                )}
            </div>
        </div>
    );
}

export function DashboardEmptyNotice({ schoolYear, onResetFilters }) {
    return (
        <div
            className="card-retro p-4 mb-4 text-center fade-in"
            style={{ backgroundColor: "#fffdf7" }}
        >
            <i
                className="bi bi-folder-x text-muted d-block mb-2"
                style={{ fontSize: "2.8rem" }}
            ></i>
            <h6 className="fw-bold font-monospace text-uppercase text-dark mb-1">
                NO STUDENT RECORDS FOR SELECTED SCOPE ({schoolYear || "N/A"})
            </h6>
            <p className="small text-muted font-monospace mb-3">
                All counters are safely set to zero. Try choosing another school
                year, term, or clearing filters.
            </p>
            {onResetFilters && (
                <button
                    type="button"
                    onClick={onResetFilters}
                    className="btn btn-sm btn-dark btn-press-retro font-monospace fw-bold px-3 py-2"
                    title="Reset Filters"
                >
                    <i className="bi bi-arrow-counterclockwise me-1"></i>
                    RESET FILTERS
                </button>
            )}
        </div>
    );
}
