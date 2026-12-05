import React, { useEffect, useMemo, useState } from "react";
import { Line, Bar } from "react-chartjs-2";
import { BASE_CHART_OPTIONS, RETRO_PALETTE } from "./chartTheme";

const FEEDERS_PER_PAGE = 5;

export default function ManagementAnalyticsSection({ management, dateRange }) {
    const intake = management?.intake_trend || {
        grouping: "daily",
        labels: [],
        new_applications: [],
        officially_enrolled: [],
    };
    const profile = management?.academic_profile || {
        overall_avg_gwa: null,
        graded_students_count: 0,
        avg_gwa_per_strand: [],
        top_feeder_schools: [],
    };

    const feeders = profile.top_feeder_schools || [];
    const [feederPage, setFeederPage] = useState(1);

    const totalFeederPages = Math.max(
        1,
        Math.ceil(feeders.length / FEEDERS_PER_PAGE),
    );

    // Auto-reset sa Page 1 kapag nagbago ang global filters
    useEffect(() => {
        setFeederPage(1);
    }, [feeders]);

    const paginatedFeeders = useMemo(() => {
        const start = (feederPage - 1) * FEEDERS_PER_PAGE;
        return feeders.slice(start, start + FEEDERS_PER_PAGE);
    }, [feeders, feederPage]);

    const hasIntakeActivity = useMemo(
        () =>
            (intake.new_applications || []).some((v) => v > 0) ||
            (intake.officially_enrolled || []).some((v) => v > 0),
        [intake],
    );

    const intakeChartData = useMemo(
        () => ({
            labels: intake.labels || [],
            datasets: [
                {
                    label: "New Applications",
                    data: intake.new_applications || [],
                    borderColor: "#F4D03F",
                    backgroundColor: "rgba(244, 208, 63, 0.25)",
                    pointBackgroundColor: "#F4D03F",
                    pointBorderColor: "#000000",
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.15,
                },
                {
                    label: "Officially Enrolled",
                    data: intake.officially_enrolled || [],
                    borderColor: "#3F9AAE",
                    backgroundColor: "rgba(63, 154, 174, 0.2)",
                    pointBackgroundColor: "#3F9AAE",
                    pointBorderColor: "#000000",
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.15,
                },
            ],
        }),
        [intake],
    );

    const intakeOptions = useMemo(
        () => ({
            ...BASE_CHART_OPTIONS,
            interaction: { mode: "index", intersect: false },
            scales: {
                x: {
                    ticks: {
                        maxRotation: 45,
                        autoSkip: true,
                        maxTicksLimit: 10,
                        color: "#000000",
                        font: {
                            family: "'Courier New', monospace",
                            weight: "bold",
                            size: 10,
                        },
                    },
                    grid: { display: false },
                },
                y: {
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
            },
        }),
        [],
    );

    const gwaRows = profile.avg_gwa_per_strand || [];
    const gwaChartData = useMemo(
        () => ({
            labels: gwaRows.map((g) => g.code),
            datasets: [
                {
                    label: "Average GWA",
                    data: gwaRows.map((g) => g.avg_gwa),
                    backgroundColor: gwaRows.map(
                        (_, idx) => RETRO_PALETTE[idx % RETRO_PALETTE.length],
                    ),
                    borderColor: "#000000",
                    borderWidth: 2,
                    maxBarThickness: 48,
                },
            ],
        }),
        [gwaRows],
    );

    const gwaOptions = useMemo(
        () => ({
            ...BASE_CHART_OPTIONS,
            plugins: {
                ...BASE_CHART_OPTIONS.plugins,
                legend: { display: false },
                tooltip: {
                    ...BASE_CHART_OPTIONS.plugins.tooltip,
                    callbacks: {
                        label: (ctx) => {
                            const row = gwaRows[ctx.dataIndex];
                            if (!row) return "";
                            return ` Avg GWA: ${row.avg_gwa} (${row.graded_count} graded)`;
                        },
                    },
                },
            },
            scales: {
                x: {
                    ticks: {
                        color: "#000000",
                        font: {
                            family: "'Courier New', monospace",
                            weight: "bold",
                        },
                    },
                    grid: { display: false },
                },
                y: {
                    min: 70,
                    max: 100,
                    ticks: {
                        stepSize: 5,
                        color: "#000000",
                        font: {
                            family: "'Courier New', monospace",
                            weight: "bold",
                        },
                    },
                    grid: { color: "rgba(0,0,0,0.08)" },
                },
            },
        }),
        [gwaRows],
    );

    if (!management) return null;

    const fromFeeder =
        feeders.length === 0 ? 0 : (feederPage - 1) * FEEDERS_PER_PAGE + 1;
    const toFeeder = Math.min(feederPage * FEEDERS_PER_PAGE, feeders.length);

    return (
        <section
            className="mb-4"
            aria-label="Executive Intake and Academic Profile"
        >
            {/* Section Divider */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h5 className="fw-bold font-monospace text-uppercase mb-0 text-dark">
                    <i className="bi bi-graph-up-arrow me-2 text-retro-primary"></i>
                    Executive Intake &amp; Academic Profile
                </h5>
                <span className="badge rounded-0 border border-2 border-dark bg-dark text-warning font-monospace btn-action-retro">
                    ADMIN &amp; HEAD VIEW
                </span>
            </div>

            <div className="row g-4 mb-4">
                <div className="col-12">
                    <div className="card-retro bg-white">
                        <div
                            className="card-header bg-white py-3 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2"
                            style={{ borderBottom: "2px solid black" }}
                        >
                            <span className="fw-bold font-monospace text-uppercase small">
                                <i className="bi bi-activity me-2 text-retro-primary"></i>
                                Enrollment Intake Trend (
                                {String(
                                    intake.grouping || "daily",
                                ).toUpperCase()}
                                )
                            </span>
                            {dateRange?.start_date && dateRange?.end_date && (
                                <span className="badge rounded-0 border border-dark bg-light text-dark font-monospace btn-action-retro">
                                    {dateRange.start_date} to{" "}
                                    {dateRange.end_date}
                                </span>
                            )}
                        </div>
                        <div
                            className="card-body p-3"
                            style={{ height: "320px" }}
                        >
                            {hasIntakeActivity ? (
                                <Line
                                    data={intakeChartData}
                                    options={intakeOptions}
                                />
                            ) : (
                                <div className="d-flex flex-column align-items-center justify-content-center h-100 text-center">
                                    <i
                                        className="bi bi-graph-up text-muted mb-2"
                                        style={{ fontSize: "2.5rem" }}
                                    ></i>
                                    <p className="small fw-bold font-monospace text-muted mb-0">
                                        No student intake recorded within{" "}
                                        {dateRange?.start_date} to{" "}
                                        {dateRange?.end_date}.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="row g-4">
                {/* Average GWA per Strand */}
                <div className="col-12 col-lg-6">
                    <div className="card-retro bg-white h-100 d-flex flex-column">
                        <div
                            className="card-header bg-white py-3 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2"
                            style={{ borderBottom: "2px solid black" }}
                        >
                            <span className="fw-bold font-monospace text-uppercase small">
                                <i className="bi bi-award-fill me-2 text-retro-primary"></i>
                                Average GWA per Strand
                            </span>
                            <span className="badge rounded-0 border border-dark bg-warning text-dark font-monospace btn-action-retro">
                                OVERALL:{" "}
                                {profile.overall_avg_gwa !== null
                                    ? profile.overall_avg_gwa
                                    : "N/A"}{" "}
                                ({profile.graded_students_count} GRADED)
                            </span>
                        </div>
                        <div
                            className="card-body p-3 flex-grow-1"
                            style={{ minHeight: "290px" }}
                        >
                            {gwaRows.length > 0 ? (
                                <Bar data={gwaChartData} options={gwaOptions} />
                            ) : (
                                <div className="d-flex flex-column align-items-center justify-content-center h-100 text-center">
                                    <i
                                        className="bi bi-award text-muted mb-2"
                                        style={{ fontSize: "2.4rem" }}
                                    ></i>
                                    <p className="small fw-bold font-monospace text-muted mb-0">
                                        No General Average records available for
                                        this scope.
                                    </p>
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
                                <i className="bi bi-buildings-fill me-2 text-retro-primary"></i>
                                Feeder JHS Schools
                            </span>
                            <span className="badge rounded-0 border border-dark bg-light text-dark font-monospace btn-action-retro">
                                {feeders.length > 0
                                    ? `${fromFeeder}-${toFeeder} OF ${feeders.length}`
                                    : "0 TOTAL"}
                            </span>
                        </div>

                        <div
                            className={`card-body p-3 flex-grow-1 d-flex flex-column ${
                                paginatedFeeders.length > 0
                                    ? "justify-content-start"
                                    : "justify-content-center"
                            }`}
                        >
                            {paginatedFeeders.length > 0 ? (
                                <div className="d-flex flex-column gap-3">
                                    {paginatedFeeders.map((school, index) => {
                                        const rank =
                                            (feederPage - 1) *
                                                FEEDERS_PER_PAGE +
                                            index +
                                            1;
                                        return (
                                            <div
                                                key={`${school.school_name}-${rank}`}
                                            >
                                                <div className="d-flex justify-content-between align-items-center mb-1 gap-2">
                                                    <span
                                                        className="small fw-bold font-monospace text-dark text-truncate"
                                                        title={
                                                            school.school_name
                                                        }
                                                    >
                                                        #{rank}{" "}
                                                        {school.school_name}
                                                    </span>
                                                    <span className="small fw-bold font-monospace text-nowrap">
                                                        {school.count.toLocaleString()}{" "}
                                                        ({school.share_pct}%)
                                                    </span>
                                                </div>
                                                <div
                                                    className="w-100 bg-light border border-2 border-dark"
                                                    style={{
                                                        height: "14px",
                                                        borderRadius: "3px",
                                                        overflow: "hidden",
                                                    }}
                                                >
                                                    <div
                                                        style={{
                                                            width: `${Math.min(100, Math.max(4, school.share_pct))}%`,
                                                            height: "100%",
                                                            backgroundColor:
                                                                RETRO_PALETTE[
                                                                    (rank - 1) %
                                                                        RETRO_PALETTE.length
                                                                ],
                                                            transition:
                                                                "width 0.3s ease",
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="text-center py-4">
                                    <i
                                        className="bi bi-buildings text-muted mb-2 d-block"
                                        style={{ fontSize: "2.4rem" }}
                                    ></i>
                                    <p className="small fw-bold font-monospace text-muted mb-0">
                                        No feeder school records available for
                                        this scope.
                                    </p>
                                </div>
                            )}
                        </div>

                        {feeders.length > 0 && (
                            <div
                                className="card-footer bg-white py-2 px-3 d-flex justify-content-end align-items-center"
                                style={{ borderTop: "2px solid black" }}
                            >
                                <nav aria-label="Feeder schools pagination">
                                    <ul className="pagination pagination-sm mb-0">
                                        <li
                                            className={`page-item ${feederPage <= 1 ? "disabled" : ""}`}
                                        >
                                            <button
                                                type="button"
                                                className="page-link border-2 border-dark text-dark fw-bold rounded-0 me-1 px-2 py-1 font-monospace"
                                                style={{ fontSize: "0.7rem" }}
                                                disabled={feederPage <= 1}
                                                onClick={() =>
                                                    setFeederPage((prev) =>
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
                                                PAGE {feederPage} OF{" "}
                                                {totalFeederPages}
                                            </span>
                                        </li>
                                        <li
                                            className={`page-item ${feederPage >= totalFeederPages ? "disabled" : ""}`}
                                        >
                                            <button
                                                type="button"
                                                className="page-link border-2 border-dark text-dark fw-bold rounded-0 ms-1 px-2 py-1 font-monospace"
                                                style={{ fontSize: "0.7rem" }}
                                                disabled={
                                                    feederPage >=
                                                    totalFeederPages
                                                }
                                                onClick={() =>
                                                    setFeederPage((prev) =>
                                                        Math.min(
                                                            totalFeederPages,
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
