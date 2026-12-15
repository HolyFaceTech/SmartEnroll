import React, { useState } from "react";
import { Link } from "react-router-dom";

const MAX_ROWS = 5;

const formatShortDate = (iso) => {
    if (!iso) return "N/A";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "N/A";
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(dt);
};

export default function ActionableQueuesCard({
    queues,
    role = "",
    capabilities = {},
}) {
    const [activeTab, setActiveTab] = useState("students");

    const rawPendingStudents = queues?.pending_students || [];
    const rawPendingRequests = queues?.pending_requests || [];
    const rawCriticalSections = queues?.critical_sections || [];

    const pendingStudents = rawPendingStudents.slice(0, MAX_ROWS);
    const pendingRequests = rawPendingRequests.slice(0, MAX_ROWS);
    const criticalSections = rawCriticalSections.slice(0, MAX_ROWS);

    const totals = {
        students: queues?.totals?.pending_students ?? rawPendingStudents.length,
        requests: queues?.totals?.pending_requests ?? rawPendingRequests.length,
        sections:
            queues?.totals?.critical_sections ?? rawCriticalSections.length,
    };

    const tabs = [
        {
            key: "students",
            label: "Pending Students",
            count: totals.students,
        },
        {
            key: "requests",
            label: "Doc Requests",
            count: totals.requests,
        },
        {
            key: "sections",
            label: "Critical Sections",
            count: totals.sections,
        },
    ];

    const activeTotal = totals[activeTab] || 0;
    const activeShown =
        activeTab === "students"
            ? pendingStudents.length
            : activeTab === "requests"
              ? pendingRequests.length
              : criticalSections.length;

    const footerAction = (() => {
        if (activeTab === "students") {
            return capabilities.can_manage_students
                ? { to: `/${role}/students`, label: "PROCESS STUDENTS" }
                : { to: `/${role}/reports`, label: "OPEN SUMMARY REPORT" };
        }
        if (activeTab === "requests") {
            return capabilities.can_manage_requests
                ? { to: `/${role}/requests`, label: "MANAGE REQUESTS" }
                : { to: `/${role}/reports`, label: "DOCUMENT REQUESTS REPORT" };
        }
        return capabilities.can_manage_sections
            ? { to: `/${role}/sections`, label: "MANAGE SECTIONS" }
            : { to: `/${role}/reports`, label: "SECTION CAPACITY REPORT" };
    })();

    const isStudentsFull = pendingStudents.length === MAX_ROWS;
    const isRequestsFull = pendingRequests.length === MAX_ROWS;
    const isSectionsFull = criticalSections.length === MAX_ROWS;

    return (
        <div className="card-retro bg-white h-100 d-flex flex-column">
            <div
                className="card-header bg-white py-3 px-3"
                style={{ borderBottom: "2px solid black" }}
            >
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                    <span className="fw-bold font-monospace text-uppercase small">
                        <i className="bi bi-list-check me-2 text-retro-primary"></i>
                        Actionable Queues (Oldest First)
                    </span>
                    <span className="badge rounded-0 border border-dark bg-light text-dark font-monospace btn-action-retro">
                        {capabilities.can_manage_students
                            ? "ACTIONABLE"
                            : "READ-ONLY"}
                    </span>
                </div>

                <div className="d-flex flex-wrap gap-2">
                    {tabs.map((tab) => {
                        const isActive = activeTab === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setActiveTab(tab.key)}
                                className={`badge rounded-0 text-uppercase border border-2 border-dark px-2 py-2 font-monospace btn-action-retro d-inline-flex align-items-center gap-1 ${
                                    isActive
                                        ? "bg-dark text-warning"
                                        : "bg-white text-dark"
                                }`}
                                style={{
                                    cursor: "pointer",
                                    fontSize: "0.72rem",
                                }}
                            >
                                <span>{tab.label}</span>
                                <span className="ms-1 px-1">
                                    ({Number(tab.count || 0).toLocaleString()})
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="card-body p-0 flex-grow-1 d-flex flex-column">
                {activeTab === "students" &&
                    (pendingStudents.length > 0 ? (
                        <div
                            className={`table-responsive ${isStudentsFull ? "flex-grow-1 d-flex flex-column" : ""}`}
                        >
                            <table
                                className={`table table-hover align-middle mb-0 text-nowrap ${isStudentsFull ? "h-100" : ""}`}
                            >
                                <thead
                                    style={{
                                        backgroundColor:
                                            "var(--color-secondary)",
                                        borderBottom: "2px solid black",
                                    }}
                                >
                                    <tr className="text-uppercase small fw-bold font-monospace">
                                        <th className="ps-3 py-2 text-dark">
                                            Student Info.
                                        </th>
                                        <th className="py-2 text-dark text-center">
                                            Strand | Grade
                                        </th>
                                        <th className="pe-3 py-2 text-end text-dark">
                                            Waiting
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="font-monospace small">
                                    {pendingStudents.map((s, idx) => {
                                        const isLastFullRow =
                                            isStudentsFull &&
                                            idx === pendingStudents.length - 1;
                                        const tdBorderClass = isLastFullRow
                                            ? "border-bottom-0"
                                            : "";

                                        return (
                                            <tr
                                                key={s.id}
                                                style={{
                                                    borderBottom: isLastFullRow
                                                        ? "none"
                                                        : "1px solid #000",
                                                }}
                                            >
                                                <td
                                                    className={`ps-3 py-2 ${tdBorderClass}`}
                                                    style={{
                                                        maxWidth: "210px",
                                                    }}
                                                >
                                                    <div
                                                        className="fw-bold text-dark text-truncate"
                                                        title={s.full_name}
                                                    >
                                                        {s.full_name}
                                                    </div>
                                                    <div
                                                        className="text-muted"
                                                        style={{
                                                            fontSize: "0.72rem",
                                                        }}
                                                    >
                                                        LRN: {s.lrn}
                                                    </div>
                                                </td>
                                                <td
                                                    className={`py-2 text-center ${tdBorderClass}`}
                                                >
                                                    <span className="text-primary fw-bold me-1">
                                                        {s.strand_code}
                                                    </span>{" "}
                                                    |{" "}
                                                    <span className="text-dark fw-bold">
                                                        G-{s.grade_level}
                                                    </span>
                                                </td>
                                                <td
                                                    className={`pe-3 py-2 text-end ${tdBorderClass}`}
                                                >
                                                    <span
                                                        className={`badge rounded-0 border border-dark btn-action-retro ${
                                                            s.days_pending >= 7
                                                                ? "bg-danger text-white"
                                                                : "bg-warning text-dark"
                                                        }`}
                                                    >
                                                        {s.days_pending === 0
                                                            ? "TODAY"
                                                            : `${s.days_pending} ${
                                                                  s.days_pending >
                                                                  1
                                                                      ? "Days"
                                                                      : "Day"
                                                              }`}
                                                    </span>
                                                    <div
                                                        className="text-success mt-1"
                                                        style={{
                                                            fontSize: "0.68rem",
                                                        }}
                                                    >
                                                        {formatShortDate(
                                                            s.created_at,
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex-grow-1 d-flex flex-column align-items-center justify-content-center text-center py-5 px-3">
                            <i
                                className="bi bi-check2-circle text-success mb-2 d-block"
                                style={{ fontSize: "2.3rem" }}
                            ></i>
                            <p className="small fw-bold font-monospace text-muted mb-0">
                                No pending student applications in this filter
                                scope.
                            </p>
                        </div>
                    ))}

                {activeTab === "requests" &&
                    (pendingRequests.length > 0 ? (
                        <div
                            className={`table-responsive ${isRequestsFull ? "flex-grow-1 d-flex flex-column" : ""}`}
                        >
                            <table
                                className={`table table-hover align-middle mb-0 text-nowrap ${isRequestsFull ? "h-100" : ""}`}
                            >
                                <thead
                                    style={{
                                        backgroundColor:
                                            "var(--color-secondary)",
                                        borderBottom: "2px solid black",
                                    }}
                                >
                                    <tr className="text-uppercase small fw-bold font-monospace">
                                        <th className="ps-3 py-2 text-dark">
                                            Student
                                        </th>
                                        <th className="py-2 text-dark">
                                            Document Type
                                        </th>
                                        <th className="pe-3 py-2 text-end text-dark">
                                            Waiting
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="font-monospace small">
                                    {pendingRequests.map((r, idx) => {
                                        const isLastFullRow =
                                            isRequestsFull &&
                                            idx === pendingRequests.length - 1;
                                        const tdBorderClass = isLastFullRow
                                            ? "border-bottom-0"
                                            : "";

                                        return (
                                            <tr
                                                key={r.id}
                                                style={{
                                                    borderBottom: isLastFullRow
                                                        ? "none"
                                                        : "1px solid #000",
                                                }}
                                            >
                                                <td
                                                    className={`ps-3 py-2 ${tdBorderClass}`}
                                                    style={{
                                                        maxWidth: "190px",
                                                    }}
                                                >
                                                    <div
                                                        className="fw-bold text-dark text-truncate"
                                                        title={r.student_name}
                                                    >
                                                        {r.student_name}
                                                    </div>
                                                    <div
                                                        className="text-muted"
                                                        style={{
                                                            fontSize: "0.72rem",
                                                        }}
                                                    >
                                                        LRN: {r.lrn}
                                                    </div>
                                                </td>
                                                <td
                                                    className={`py-2 ${tdBorderClass}`}
                                                    style={{
                                                        maxWidth: "200px",
                                                    }}
                                                >
                                                    <div
                                                        className="fw-bold text-dark text-truncate"
                                                        title={r.type}
                                                    >
                                                        {r.type}
                                                    </div>
                                                    <div
                                                        className="text-muted text-truncate"
                                                        style={{
                                                            fontSize: "0.72rem",
                                                        }}
                                                        title={r.purpose}
                                                    >
                                                        {r.purpose}
                                                    </div>
                                                </td>
                                                <td
                                                    className={`pe-3 py-2 text-end ${tdBorderClass}`}
                                                >
                                                    <span
                                                        className={`badge rounded-0 border border-dark btn-action-retro ${
                                                            r.days_waiting >= 5
                                                                ? "bg-danger text-white"
                                                                : "bg-warning text-dark"
                                                        }`}
                                                    >
                                                        {r.days_waiting === 0
                                                            ? "TODAY"
                                                            : `${r.days_waiting} ${
                                                                  r.days_waiting >
                                                                  1
                                                                      ? "Days"
                                                                      : "Day"
                                                              }`}
                                                    </span>
                                                    <div
                                                        className="text-success mt-1"
                                                        style={{
                                                            fontSize: "0.68rem",
                                                        }}
                                                    >
                                                        {formatShortDate(
                                                            r.created_at,
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex-grow-1 d-flex flex-column align-items-center justify-content-center text-center py-5 px-3">
                            <i
                                className="bi bi-check2-circle text-success mb-2 d-block"
                                style={{ fontSize: "2.3rem" }}
                            ></i>
                            <p className="small fw-bold font-monospace text-muted mb-0">
                                All document requests are processed.
                            </p>
                        </div>
                    ))}

                {activeTab === "sections" &&
                    (criticalSections.length > 0 ? (
                        <div
                            className={`table-responsive ${isSectionsFull ? "flex-grow-1 d-flex flex-column" : ""}`}
                        >
                            <table
                                className={`table table-hover align-middle mb-0 text-nowrap ${isSectionsFull ? "h-100" : ""}`}
                            >
                                <thead
                                    style={{
                                        backgroundColor:
                                            "var(--color-secondary)",
                                        borderBottom: "2px solid black",
                                    }}
                                >
                                    <tr className="text-uppercase small fw-bold font-monospace">
                                        <th className="ps-3 py-2 text-dark">
                                            Section
                                        </th>
                                        <th className="py-2 text-center text-dark">
                                            Slots
                                        </th>
                                        <th className="pe-3 py-2 text-end text-dark">
                                            Status
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="font-monospace small">
                                    {criticalSections.map((sec, idx) => {
                                        const isLastFullRow =
                                            isSectionsFull &&
                                            idx === criticalSections.length - 1;
                                        const tdBorderClass = isLastFullRow
                                            ? "border-bottom-0"
                                            : "";

                                        return (
                                            <tr
                                                key={sec.section_id}
                                                style={{
                                                    borderBottom: isLastFullRow
                                                        ? "none"
                                                        : "1px solid #000",
                                                }}
                                            >
                                                <td
                                                    className={`ps-3 py-2 ${tdBorderClass}`}
                                                    style={{
                                                        maxWidth: "210px",
                                                    }}
                                                >
                                                    <div
                                                        className="fw-bold text-dark text-truncate"
                                                        title={sec.name}
                                                    >
                                                        {sec.name}
                                                    </div>
                                                    <div
                                                        className="text-muted"
                                                        style={{
                                                            fontSize: "0.72rem",
                                                        }}
                                                    >
                                                        {sec.strand_code} •
                                                        Grade {sec.grade_level}
                                                    </div>
                                                </td>
                                                <td
                                                    className={`py-2 text-center fw-bold ${tdBorderClass}`}
                                                >
                                                    {sec.enrolled} /{" "}
                                                    {sec.capacity}
                                                </td>
                                                <td
                                                    className={`pe-3 py-2 text-end ${tdBorderClass}`}
                                                >
                                                    <span
                                                        className={`badge rounded-0 border border-dark btn-action-retro ${
                                                            sec.slot_status ===
                                                            "full"
                                                                ? "bg-danger text-white"
                                                                : "bg-warning text-dark"
                                                        }`}
                                                    >
                                                        {sec.slot_status ===
                                                        "full"
                                                            ? "FULL"
                                                            : "NEAR FULL"}{" "}
                                                        {sec.utilization_pct}%
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="flex-grow-1 d-flex flex-column align-items-center justify-content-center text-center py-5 px-3">
                            <i
                                className="bi bi-grid-3x3-gap text-success mb-2 d-block"
                                style={{ fontSize: "2.3rem" }}
                            ></i>
                            <p className="small fw-bold font-monospace text-muted mb-0">
                                No sections are near capacity (&ge;85%) right
                                now.
                            </p>
                        </div>
                    ))}
            </div>

            <div
                className="card-footer bg-white py-2 px-3 d-flex justify-content-between align-items-center flex-wrap gap-2"
                style={{ borderTop: "2px solid black" }}
            >
                <small className="font-monospace text-muted fw-bold">
                    {activeTotal > activeShown
                        ? `Showing oldest ${activeShown} of ${activeTotal.toLocaleString()}`
                        : ""}
                </small>
                <Link
                    type="button"
                    to={footerAction.to}
                    className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                    style={{ color: "#3F9AAE" }}
                >
                    {footerAction.label} &rarr;
                </Link>
            </div>
        </div>
    );
}
