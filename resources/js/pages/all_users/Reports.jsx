import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";
import ReportModal from "../../components/system/ReportModal";

const REPORT_CATALOG = [
    {
        key: "student-summary",
        number: 1,
        title: "Student Statistical Summary",
        desc: "Breakdown by Grade 11/12, Strand, Section, Gender, and Learning Modality across all 6 student statuses.",
        category: "academic",
        badge: "SCHOOL YEAR",
        icon: "bi-bar-chart-fill",
        color: "#3F9AAE",
        roles: ["admin", "head", "staff"],
        needsSchoolYear: true,
        needsDateRange: false,
    },
    {
        key: "school-masterlist",
        number: 2,
        title: "School-Wide Masterlist",
        desc: "Complete student directory grouped by section or in flat DepEd LIS-ready format (39-column CSV + PDF).",
        category: "academic",
        badge: "SCHOOL YEAR",
        icon: "bi-people-fill",
        color: "#2D3436",
        roles: ["admin", "head", "staff"],
        needsSchoolYear: true,
        needsDateRange: false,
    },
    {
        key: "section-capacity",
        number: 3,
        title: "Section Capacity & Slots",
        desc: "Real-time headcount vs. max capacity, remaining slots, % utilization, and Full / Near Full / Open tags.",
        category: "academic",
        badge: "LIVE SNAPSHOT",
        icon: "bi-diagram-3-fill",
        color: "#27ae60",
        roles: ["admin", "head", "staff"],
        needsSchoolYear: false,
        needsDateRange: false,
    },
    {
        key: "incomplete-requirements",
        number: 4,
        title: "Incomplete Requirements Audit",
        desc: "Tracks missing digital uploads and hard-copy checkboxes (including SAF Annex E & F) with guardian contacts.",
        category: "operations",
        badge: "SCHOOL YEAR",
        icon: "bi-folder-x",
        color: "#e67e22",
        roles: ["admin", "head", "staff"],
        needsSchoolYear: true,
        needsDateRange: false,
    },
    {
        key: "document-requests",
        number: 5,
        title: "Document Requests & Issuance",
        desc: "Pending vs. released summary by document type plus itemized log of claimants and processing staff.",
        category: "operations",
        badge: "DATE RANGE",
        icon: "bi-file-earmark-check-fill",
        color: "#8e44ad",
        roles: ["admin", "head", "staff"],
        needsSchoolYear: false,
        needsDateRange: true,
    },
    {
        key: "curriculum-checklist",
        number: 6,
        title: "Curriculum & Subject Checklist",
        desc: "Printable subject offering matrix organized by Strand, Grade Level (11/12), Term, and Core Subjects.",
        category: "academic",
        badge: "LIVE SNAPSHOT",
        icon: "bi-journal-bookmark-fill",
        color: "#16a085",
        roles: ["admin", "head", "staff"],
        needsSchoolYear: false,
        needsDateRange: false,
    },
    {
        key: "enrollment-trend",
        number: 7,
        title: "Enrollment Trend & Academic Profile",
        desc: "Executive report covering daily/weekly intake, top feeder JHS schools, and General Average distribution.",
        category: "governance",
        badge: "SY + DATE RANGE",
        icon: "bi-graph-up-arrow",
        color: "#2980b9",
        roles: ["admin", "head"],
        needsSchoolYear: true,
        needsDateRange: true,
    },
    {
        key: "user-accounts",
        number: 8,
        title: "User Accounts & Access Audit",
        desc: "System user directory tracking roles, active/inactive status, email verification, and last login timestamps.",
        category: "governance",
        badge: "LIVE SNAPSHOT",
        icon: "bi-shield-lock-fill",
        color: "#d35400",
        roles: ["admin", "head"],
        needsSchoolYear: false,
        needsDateRange: false,
    },
    {
        key: "staff-activity",
        number: 9,
        title: "Staff Activity & Productivity",
        desc: "Aggregated action matrix (logins, creates, updates, deletes, exports, imports) per user within a date range.",
        category: "governance",
        badge: "DATE RANGE",
        icon: "bi-activity",
        color: "#c0392b",
        roles: ["admin", "head"],
        needsSchoolYear: false,
        needsDateRange: true,
    },
    {
        key: "system-health",
        number: 10,
        title: "System Status, Maintenance & Bin",
        desc: "IT Admin report combining system status history, maintenance logs, and live Recycle Bin counts per module.",
        category: "governance",
        badge: "DATE RANGE + LIVE",
        icon: "bi-hdd-rack-fill",
        color: "#34495e",
        roles: ["admin"],
        needsSchoolYear: false,
        needsDateRange: true,
    },
];

const getStoredUserRole = () => {
    try {
        const raw =
            localStorage.getItem("user") || sessionStorage.getItem("user");
        return raw ? JSON.parse(raw)?.role || "" : "";
    } catch {
        return "";
    }
};

export default function Reports({ title = "System Reports" }) {
    const [meta, setMeta] = useState(null);
    const [isMetaLoading, setIsMetaLoading] = useState(true);
    const [activeCategory, setActiveCategory] = useState("all");
    const [selectedReport, setSelectedReport] = useState(null);
    const [showModal, setShowModal] = useState(false);

    const userRole = useMemo(() => getStoredUserRole(), []);

    useEffect(() => {
        const fetchMeta = async () => {
            setIsMetaLoading(true);
            const token =
                localStorage.getItem("token") ||
                sessionStorage.getItem("token");

            try {
                const res = await axios.get("/api/reports/meta", {
                    headers: { Authorization: `Bearer ${token}` },
                });
                setMeta(res.data);
            } catch (error) {
                Toast.fire({
                    icon: "error",
                    title:
                        error.response?.data?.message ||
                        "Failed to load report filter metadata.",
                });
            } finally {
                setIsMetaLoading(false);
            }
        };

        fetchMeta();
    }, []);

    const visibleReports = useMemo(() => {
        const allowedFromApi = Array.isArray(meta?.allowed_reports)
            ? meta.allowed_reports
            : null;

        return REPORT_CATALOG.filter((item) => {
            const roleAllowed = allowedFromApi
                ? allowedFromApi.includes(item.key)
                : item.roles.includes(userRole);

            if (!roleAllowed) return false;
            if (activeCategory === "all") return true;
            return item.category === activeCategory;
        });
    }, [meta, userRole, activeCategory]);

    const handleOpenModal = (report) => {
        setSelectedReport(report);
        setShowModal(true);
    };

    const categories = [
        { key: "all", label: "ALL REPORTS" },
        { key: "academic", label: "ACADEMIC" },
        { key: "operations", label: "OPERATIONS" },
        ...(userRole === "admin" || userRole === "head"
            ? [{ key: "governance", label: "EXECUTIVE & AUDIT" }]
            : []),
    ];

    return (
        <div className="container-fluid fade-in mb-5">
            <div
                className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4 pb-3"
                style={{ borderBottom: "2px solid black" }}
            >
                <div>
                    <h2
                        className="fw-bold mb-0 font-monospace text-uppercase"
                        style={{ textShadow: "2px 2px 0 #fff" }}
                    >
                        {title}
                    </h2>
                    <p className="text-muted small mb-0 font-monospace fw-bold">
                        Generate Official PDF Documents &amp; Sanitized CSV
                        Exports
                        {meta?.active_setting?.school_year && (
                            <span className="ms-2 badge bg-dark text-warning rounded-0 border border-dark px-2 py-1 font-monospace btn-action-retro">
                                ACTIVE SY: {meta.active_setting.school_year} |{" "}
                                {meta.active_setting.term} TERM
                            </span>
                        )}
                    </p>
                </div>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
                <span
                    className="d-inline-flex align-items-center text-dark me-1"
                    title="Filter by Category"
                >
                    <i className="bi bi-funnel-fill fs-5"></i> :
                </span>

                {categories.map((cat) => {
                    const isActive = activeCategory === cat.key;
                    return (
                        <button
                            key={cat.key}
                            type="button"
                            className={`badge rounded-0 border border-dark px-3 py-2 font-monospace btn-action-retro ${
                                isActive
                                    ? "bg-dark text-warning"
                                    : "bg-white text-dark"
                            }`}
                            style={{ cursor: "pointer", fontSize: "0.8rem" }}
                            onClick={() => setActiveCategory(cat.key)}
                        >
                            {cat.label}
                        </button>
                    );
                })}
            </div>

            <div className="row g-4">
                {visibleReports.map((report) => (
                    <div className="col-md-6 col-lg-4" key={report.key}>
                        <div
                            className="card-retro h-100 p-0 cursor-pointer hover-scale bg-white d-flex flex-column"
                            style={{ transition: "0.2s" }}
                            onClick={() => handleOpenModal(report)}
                        >
                            <div className="card-header bg-light border-bottom border-2 border-dark d-flex justify-content-between align-items-center py-2 px-3">
                                <span className="badge bg-dark rounded-0 border border-dark px-2 py-1 btn-action-retro">
                                    #{String(report.number).padStart(2, "0")} •{" "}
                                    {report.badge}
                                </span>
                                <span className="small fw-bold font-monospace text-muted">
                                    PDF • CSV
                                </span>
                            </div>

                            <div className="card-body text-center py-4 px-3 d-flex flex-column align-items-center flex-grow-1">
                                <div
                                    className="d-flex align-items-center justify-content-center border border-2 border-dark mb-3"
                                    style={{
                                        width: "66px",
                                        height: "66px",
                                        backgroundColor: report.color,
                                        borderRadius: "50%",
                                        boxShadow: "4px 4px 0 #000",
                                    }}
                                >
                                    <i
                                        className={`bi ${report.icon} fs-2 text-white`}
                                    ></i>
                                </div>

                                <h5 className="fw-bold font-monospace text-uppercase mb-2">
                                    {report.title}
                                </h5>
                                <p className="text-muted small mb-4 flex-grow-1">
                                    {report.desc}
                                </p>

                                <button
                                    type="button"
                                    className="btn btn-sm btn-dark font-monospace fw-bold py-2 btn-press-retro w-100"
                                    title="Create Report"
                                >
                                    CONFIGURE &amp; GENERATE{" "}
                                    <i className="bi bi-arrow-right ms-1"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <ReportModal
                show={showModal}
                report={selectedReport}
                meta={meta}
                userRole={userRole}
                onClose={() => setShowModal(false)}
            />

            <Loading show={isMetaLoading} message="LOADING REPORTS..." />
        </div>
    );
}
