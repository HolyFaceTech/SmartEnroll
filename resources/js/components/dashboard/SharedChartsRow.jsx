import React, { useEffect, useMemo, useState } from "react";
import { Doughnut, Bar } from "react-chartjs-2";
import {
    BASE_CHART_OPTIONS,
    RETRO_PALETTE,
    SLOT_COLOR_MAP,
    STATUS_COLOR_MAP,
    centerTextPlugin,
} from "./chartTheme";

const SECTIONS_PER_PAGE = 5;

function ChartEmptyState({
    icon = "bi-bar-chart",
    message = "No data available for current filters.",
}) {
    return (
        <div className="d-flex flex-column align-items-center justify-content-center h-100 text-center px-3">
            <i
                className={`bi ${icon} text-muted mb-2`}
                style={{ fontSize: "2.4rem" }}
            ></i>
            <p className="small fw-bold font-monospace text-muted mb-0">
                {message}
            </p>
        </div>
    );
}

export default function SharedChartsRow({ charts, schoolYear }) {
    const enrolledPerStrand = charts?.enrolled_per_strand || [];
    const statusBreakdown = charts?.status_breakdown || [];
    const sectionUtilization = charts?.section_utilization || [];

    const [sectionPage, setSectionPage] = useState(1);

    const totalSectionPages = Math.max(
        1,
        Math.ceil(sectionUtilization.length / SECTIONS_PER_PAGE),
    );

    useEffect(() => {
        setSectionPage(1);
    }, [sectionUtilization]);

    const paginatedSections = useMemo(() => {
        const start = (sectionPage - 1) * SECTIONS_PER_PAGE;
        return sectionUtilization.slice(start, start + SECTIONS_PER_PAGE);
    }, [sectionUtilization, sectionPage]);

    const maxSectionCapacity = useMemo(() => {
        if (sectionUtilization.length === 0) return undefined;
        return Math.max(
            ...sectionUtilization.map((sec) =>
                Math.max(Number(sec.capacity || 0), Number(sec.enrolled || 0)),
            ),
        );
    }, [sectionUtilization]);

    const totalStrandEnrolled = useMemo(
        () =>
            enrolledPerStrand.reduce(
                (sum, item) => sum + Number(item.count || 0),
                0,
            ),
        [enrolledPerStrand],
    );

    const totalStatuses = useMemo(
        () =>
            statusBreakdown.reduce(
                (sum, item) => sum + Number(item.count || 0),
                0,
            ),
        [statusBreakdown],
    );

    const strandChartData = useMemo(() => {
        const colors = enrolledPerStrand.map(
            (_, idx) => RETRO_PALETTE[idx % RETRO_PALETTE.length],
        );
        return {
            labels: enrolledPerStrand.map((s) => `${s.code} (${s.pct}%)`),
            datasets: [
                {
                    data: enrolledPerStrand.map((s) => s.count),
                    backgroundColor: colors,
                    borderColor: "#000000",
                    borderWidth: 2,
                    hoverOffset: 6,
                },
            ],
        };
    }, [enrolledPerStrand]);

    const strandOptions = useMemo(
        () => ({
            ...BASE_CHART_OPTIONS,
            cutout: "60%",
            plugins: {
                ...BASE_CHART_OPTIONS.plugins,
                tooltip: {
                    ...BASE_CHART_OPTIONS.plugins.tooltip,
                    callbacks: {
                        label: (ctx) => {
                            const item = enrolledPerStrand[ctx.dataIndex];
                            if (!item) return "";
                            return ` ${item.code}: ${item.count.toLocaleString()} (${item.pct}%)`;
                        },
                    },
                },
            },
        }),
        [enrolledPerStrand],
    );

    const statusChartData = useMemo(
        () => ({
            labels: statusBreakdown.map((s) => s.label),
            datasets: [
                {
                    label: "Students",
                    data: statusBreakdown.map((s) => s.count),
                    backgroundColor: statusBreakdown.map(
                        (s) => STATUS_COLOR_MAP[s.status] || "#3F9AAE",
                    ),
                    borderColor: "#000000",
                    borderWidth: 2,
                    maxBarThickness: 28,
                },
            ],
        }),
        [statusBreakdown],
    );

    const statusOptions = useMemo(
        () => ({
            ...BASE_CHART_OPTIONS,
            indexAxis: "y",
            plugins: {
                ...BASE_CHART_OPTIONS.plugins,
                legend: { display: false },
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0,
                        color: "#000000",
                        font: {
                            family: "'Courier New', monospace",
                            weight: "bold",
                        },
                    },
                    grid: { color: "rgba(0,0,0,0.08)" },
                },
                y: {
                    ticks: {
                        color: "#000000",
                        font: {
                            family: "'Courier New', monospace",
                            weight: "bold",
                            size: 11,
                        },
                    },
                    grid: { display: false },
                },
            },
        }),
        [],
    );

    const sectionChartData = useMemo(
        () => ({
            labels: paginatedSections.map(
                (sec) => `${sec.name} (${sec.strand_code} G${sec.grade_level})`,
            ),
            datasets: [
                {
                    label: "Enrolled",
                    data: paginatedSections.map((sec) => sec.enrolled),
                    backgroundColor: paginatedSections.map(
                        (sec) => SLOT_COLOR_MAP[sec.slot_status] || "#3F9AAE",
                    ),
                    borderColor: "#000000",
                    borderWidth: 2,
                    maxBarThickness: 28,
                },
                {
                    label: "Remaining Slots",
                    data: paginatedSections.map((sec) => sec.remaining),
                    backgroundColor: "#f1f3f5",
                    borderColor: "#000000",
                    borderWidth: 2,
                    maxBarThickness: 28,
                },
            ],
        }),
        [paginatedSections],
    );

    const sectionOptions = useMemo(
        () => ({
            ...BASE_CHART_OPTIONS,
            indexAxis: "y",
            plugins: {
                ...BASE_CHART_OPTIONS.plugins,
                tooltip: {
                    ...BASE_CHART_OPTIONS.plugins.tooltip,
                    callbacks: {
                        afterBody: (items) => {
                            const idx = items?.[0]?.dataIndex;
                            const sec = paginatedSections[idx];
                            if (!sec) return "";
                            return `Utilization: ${sec.enrolled}/${sec.capacity} (${sec.utilization_pct}%)`;
                        },
                    },
                },
            },
            scales: {
                x: {
                    stacked: true,
                    beginAtZero: true,
                    suggestedMax: maxSectionCapacity,
                    ticks: {
                        precision: 0,
                        color: "#000000",
                        font: {
                            family: "'Courier New', monospace",
                            weight: "bold",
                        },
                    },
                    grid: { color: "rgba(0,0,0,0.08)" },
                },
                y: {
                    stacked: true,
                    ticks: {
                        color: "#000000",
                        font: {
                            family: "'Courier New', monospace",
                            weight: "bold",
                            size: 11,
                        },
                    },
                    grid: { display: false },
                },
            },
        }),
        [paginatedSections, maxSectionCapacity],
    );

    const fromSection =
        sectionUtilization.length === 0
            ? 0
            : (sectionPage - 1) * SECTIONS_PER_PAGE + 1;
    const toSection = Math.min(
        sectionPage * SECTIONS_PER_PAGE,
        sectionUtilization.length,
    );

    return (
        <section className="mb-4" aria-label="Core Enrollment Visualizations">
            <div className="row g-4">
                <div className="col-12 col-lg-4">
                    <div className="card-retro bg-white h-100 d-flex flex-column">
                        <div
                            className="card-header bg-white py-3 px-3 d-flex justify-content-between align-items-center"
                            style={{ borderBottom: "2px solid black" }}
                        >
                            <span className="fw-bold font-monospace text-uppercase small">
                                <i className="bi bi-pie-chart-fill me-2 text-retro-primary"></i>
                                Enrolled per Strand
                            </span>
                            <span className="badge rounded-0 border border-dark bg-light text-dark font-monospace btn-action-retro">
                                SY {schoolYear || "N/A"}
                            </span>
                        </div>
                        <div
                            className="card-body p-3 flex-grow-1"
                            style={{ minHeight: "310px" }}
                        >
                            {totalStrandEnrolled > 0 ? (
                                <Doughnut
                                    data={strandChartData}
                                    options={strandOptions}
                                    plugins={[centerTextPlugin]}
                                />
                            ) : (
                                <ChartEmptyState
                                    icon="bi-pie-chart"
                                    message="No enrolled students per strand yet."
                                />
                            )}
                        </div>
                    </div>
                </div>

                <div className="col-12 col-lg-4">
                    <div className="card-retro bg-white h-100 d-flex flex-column">
                        <div
                            className="card-header bg-white py-3 px-3 d-flex justify-content-between align-items-center"
                            style={{ borderBottom: "2px solid black" }}
                        >
                            <span className="fw-bold font-monospace text-uppercase small">
                                <i className="bi bi-bar-chart-steps me-2 text-retro-primary"></i>
                                Status Distribution
                            </span>
                            <span className="badge rounded-0 border border-dark bg-dark text-warning font-monospace btn-action-retro">
                                {totalStatuses.toLocaleString()} TOTAL
                            </span>
                        </div>
                        <div
                            className="card-body p-3 flex-grow-1"
                            style={{ minHeight: "310px" }}
                        >
                            {totalStatuses > 0 ? (
                                <Bar
                                    data={statusChartData}
                                    options={statusOptions}
                                />
                            ) : (
                                <ChartEmptyState
                                    icon="bi-bar-chart"
                                    message="No student statuses recorded in this scope."
                                />
                            )}
                        </div>
                    </div>
                </div>

                <div className="col-12 col-lg-4">
                    <div className="card-retro bg-white h-100 d-flex flex-column">
                        <div
                            className="card-header bg-white py-3 px-3 d-flex justify-content-between align-items-center flex-wrap gap-1"
                            style={{ borderBottom: "2px solid black" }}
                        >
                            <span className="fw-bold font-monospace text-uppercase small">
                                <i className="bi bi-building-fill-check me-2 text-retro-primary"></i>
                                Section Capacity
                            </span>
                            <span className="badge rounded-0 border border-dark bg-light text-dark font-monospace btn-action-retro">
                                {sectionUtilization.length > 0
                                    ? `${fromSection}-${toSection} OF ${sectionUtilization.length}`
                                    : "0 TOTAL"}
                            </span>
                        </div>

                        <div
                            className="card-body p-3 flex-grow-1"
                            style={{ height: "280px" }}
                        >
                            {paginatedSections.length > 0 ? (
                                <Bar
                                    data={sectionChartData}
                                    options={sectionOptions}
                                />
                            ) : (
                                <ChartEmptyState
                                    icon="bi-grid-3x3-gap"
                                    message="No active sections match the selected filters."
                                />
                            )}
                        </div>

                        {sectionUtilization.length > 0 && (
                            <div
                                className="card-footer bg-white py-2 px-3 d-flex justify-content-end align-items-center"
                                style={{ borderTop: "2px solid black" }}
                            >
                                <nav aria-label="Section capacity pagination">
                                    <ul className="pagination pagination-sm mb-0">
                                        <li
                                            className={`page-item ${sectionPage <= 1 ? "disabled" : ""}`}
                                        >
                                            <button
                                                type="button"
                                                className="page-link border-2 border-dark text-dark fw-bold rounded-0 me-1 px-2 py-1 font-monospace"
                                                style={{ fontSize: "0.7rem" }}
                                                disabled={sectionPage <= 1}
                                                onClick={() =>
                                                    setSectionPage((prev) =>
                                                        Math.max(1, prev - 1),
                                                    )
                                                }
                                            >
                                                &laquo; PREV
                                            </button>
                                        </li>
                                        <li className="page-item disabled">
                                            <span
                                                className="page-link border-2 border-dark text-dark fw-bold rounded-0 mx-1 px-2 py-1 bg-warning font-monospace"
                                                style={{ fontSize: "0.7rem" }}
                                            >
                                                PAGE {sectionPage} OF{" "}
                                                {totalSectionPages}
                                            </span>
                                        </li>
                                        <li
                                            className={`page-item ${sectionPage >= totalSectionPages ? "disabled" : ""}`}
                                        >
                                            <button
                                                type="button"
                                                className="page-link border-2 border-dark text-dark fw-bold rounded-0 ms-1 px-2 py-1 font-monospace"
                                                style={{ fontSize: "0.7rem" }}
                                                disabled={
                                                    sectionPage >=
                                                    totalSectionPages
                                                }
                                                onClick={() =>
                                                    setSectionPage((prev) =>
                                                        Math.min(
                                                            totalSectionPages,
                                                            prev + 1,
                                                        ),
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
                    </div>
                </div>
            </div>
        </section>
    );
}
