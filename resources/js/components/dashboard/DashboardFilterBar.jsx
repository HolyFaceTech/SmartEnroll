import React, { useState } from "react";
import DashboardDateRangeModal from "./DashboardDateRangeModal";

const toYmd = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

export const getPresetRange = (preset, activeSetting = null) => {
    const today = new Date();
    const end = toYmd(today);

    if (preset === "7d") {
        const start = new Date(today);
        start.setDate(today.getDate() - 6);
        return { start_date: toYmd(start), end_date: end };
    }

    if (preset === "30d") {
        const start = new Date(today);
        start.setDate(today.getDate() - 29);
        return { start_date: toYmd(start), end_date: end };
    }

    if (
        preset === "window" &&
        activeSetting?.start_date &&
        activeSetting?.end_date
    ) {
        return {
            start_date: activeSetting.start_date,
            end_date: activeSetting.end_date,
        };
    }

    if (preset === "ytd") {
        return { start_date: `${today.getFullYear()}-01-01`, end_date: end };
    }

    const fallbackStart = new Date(today);
    fallbackStart.setDate(today.getDate() - 29);
    return { start_date: toYmd(fallbackStart), end_date: end };
};

export default function DashboardFilterBar({
    meta,
    filters,
    datePreset,
    onFilterChange,
    onPresetChange,
    onCustomDateApply,
    onReset,
}) {
    const [isMobileExpanded, setIsMobileExpanded] = useState(false);
    const [showDateModal, setShowDateModal] = useState(false);

    const activeFilterCount = [
        filters.term !== "all",
        filters.grade_level !== "all",
        Boolean(filters.strand_id && filters.strand_id !== "all"),
        datePreset !== "30d",
    ].filter(Boolean).length;

    const handlePresetSelect = (preset) => {
        if (preset === "custom") {
            setShowDateModal(true);
            return;
        }
        const range = getPresetRange(preset, meta?.active_setting);
        onPresetChange(preset, range);
    };

    const handleApplyCustomRange = (range) => {
        onPresetChange("custom");
        onCustomDateApply(range);
        setShowDateModal(false);
    };

    return (
        <>
            <div className="card-retro bg-white p-3 mb-4">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div className="d-flex align-items-center flex-wrap gap-2">
                        <span className="fw-bold font-monospace text-uppercase small text-dark">
                            <i className="bi bi-funnel-fill me-1"></i>: GLOBAL
                            FILTERS
                        </span>
                        {activeFilterCount > 0 && (
                            <span className="badge rounded-0 border border-dark bg-warning text-dark font-monospace btn-action-retro">
                                {activeFilterCount} ACTIVE
                            </span>
                        )}
                        {datePreset === "custom" &&
                            filters.start_date &&
                            filters.end_date && (
                                <div className="d-inline-flex align-items-center gap-2">
                                    <span className="badge rounded-0 border border-dark bg-light btn-action-retro text-dark font-monospace d-inline-flex align-items-center gap-1">
                                        <i className="bi bi-calendar-range-fill text-retro-primary"></i>{" "}
                                        :{" "}
                                        <span>
                                            {filters.start_date} to{" "}
                                            {filters.end_date}
                                        </span>
                                    </span>

                                    <button
                                        type="button"
                                        onClick={() => setShowDateModal(true)}
                                        title="Edit Custom Date Range"
                                        aria-label="Edit Custom Date Range"
                                        className="bg-warning text-dark rounded-circle border border-2 border-dark p-0 font-monospace btn-action-retro text-decoration-none d-inline-flex align-items-center justify-content-center flex-shrink-0"
                                        style={{
                                            width: "28px",
                                            height: "28px",
                                            fontSize: "0.78rem",
                                            boxShadow: "2px 2px 0 #000",
                                        }}
                                    >
                                        <i className="bi bi-pencil-square"></i>
                                    </button>
                                </div>
                            )}
                    </div>

                    <div className="d-flex align-items-center gap-2">
                        <button
                            type="button"
                            onClick={onReset}
                            className="btn btn-sm btn-dark btn-press-retro font-monospace fw-bold px-3 py-2"
                            title="Reset Filter"
                        >
                            <i className="bi bi-arrow-counterclockwise me-2"></i>
                            RESET FILTERS
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsMobileExpanded((prev) => !prev)}
                            className="btn btn-sm btn-dark btn-press-retro font-monospace fw-bold px-3 py-2 d-lg-none"
                            title="Hide or Show"
                        >
                            <i
                                className={`bi ${isMobileExpanded ? "bi-chevron-up" : "bi-chevron-down"} me-2`}
                            ></i>
                            {isMobileExpanded ? "HIDE" : "SHOW"}
                        </button>
                    </div>
                </div>

                <div
                    className={`mt-3 ${isMobileExpanded ? "d-block" : "d-none d-lg-block"}`}
                >
                    <div className="row g-2 align-items-end">
                        <div className="col-6 col-md-4 col-lg-2">
                            <label className="form-label small fw-bold font-monospace text-uppercase mb-1">
                                <i className="bi bi-calendar-event-fill me-1"></i>{" "}
                                School Year{" "}
                                <span className="text-danger ms-1">*</span>
                            </label>
                            <select
                                className="form-control form-select-sm text-center fw-bold font-monospace"
                                value={filters.school_year}
                                onChange={(e) =>
                                    onFilterChange(
                                        "school_year",
                                        e.target.value,
                                    )
                                }
                            >
                                {(meta?.school_years || []).map((sy) => (
                                    <option key={sy} value={sy}>
                                        SY: {sy}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="col-6 col-md-4 col-lg-2">
                            <label className="form-label small fw-bold font-monospace text-uppercase mb-1">
                                <i className="bi bi-bookmark-fill me-1"></i>{" "}
                                Term <span className="text-danger ms-1">*</span>
                            </label>
                            <select
                                className="form-control form-select-sm text-center fw-bold font-monospace"
                                value={filters.term}
                                onChange={(e) =>
                                    onFilterChange("term", e.target.value)
                                }
                            >
                                <option value="all">All Terms</option>
                                {(meta?.terms || ["1st", "2nd", "3rd"]).map(
                                    (t) => (
                                        <option key={t} value={t}>
                                            {t} Term
                                        </option>
                                    ),
                                )}
                            </select>
                        </div>

                        <div className="col-6 col-md-4 col-lg-2">
                            <label className="form-label small fw-bold font-monospace text-uppercase mb-1">
                                <i className="bi bi-mortarboard-fill me-1"></i>{" "}
                                Grade Level{" "}
                                <span className="text-danger ms-1">*</span>
                            </label>
                            <select
                                className="form-control form-select-sm text-center fw-bold font-monospace"
                                value={filters.grade_level}
                                onChange={(e) =>
                                    onFilterChange(
                                        "grade_level",
                                        e.target.value,
                                    )
                                }
                            >
                                <option value="all">All Grades</option>
                                <option value="11">Grade 11</option>
                                <option value="12">Grade 12</option>
                            </select>
                        </div>

                        <div className="col-6 col-md-6 col-lg-3">
                            <label className="form-label small fw-bold font-monospace text-uppercase mb-1">
                                <i className="bi bi-diagram-3-fill me-1"></i>{" "}
                                Strand{" "}
                                <span className="text-danger ms-1">*</span>
                            </label>
                            <select
                                className="form-control form-select-sm fw-bold font-monospace"
                                value={filters.strand_id || "all"}
                                onChange={(e) =>
                                    onFilterChange("strand_id", e.target.value)
                                }
                            >
                                <option value="all">All Strands</option>
                                {(meta?.strands || []).map((strand) => (
                                    <option key={strand.id} value={strand.id}>
                                        {strand.code} — {strand.description}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="col-12 col-md-6 col-lg-3">
                            <label className="form-label small fw-bold font-monospace text-uppercase mb-1">
                                <i className="bi bi-calendar-range-fill me-1"></i>{" "}
                                Activity / Trend Range{" "}
                                <span className="text-danger ms-1">*</span>
                            </label>
                            <select
                                className="form-control form-select-sm fw-bold font-monospace"
                                value={datePreset}
                                onChange={(e) =>
                                    handlePresetSelect(e.target.value)
                                }
                            >
                                <option value="7d">Last 7 Days</option>
                                <option value="30d">Last 30 Days</option>
                                {meta?.active_setting?.start_date &&
                                    meta?.active_setting?.end_date && (
                                        <option value="window">
                                            Current Enrollment Window
                                        </option>
                                    )}
                                <option value="ytd">This Year (YTD)</option>
                                <option value="custom">Custom Range...</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            <DashboardDateRangeModal
                show={showDateModal}
                initialStart={filters.start_date}
                initialEnd={filters.end_date}
                onClose={() => setShowDateModal(false)}
                onApply={handleApplyCustomRange}
            />
        </>
    );
}
