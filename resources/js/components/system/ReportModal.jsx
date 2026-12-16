import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";
import ConfirmationModal from "../shared/ConfirmationModal";

const getTodayIso = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

const getMonthStartIso = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}-01`;
};

const getWeekStartIso = () => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.setDate(diff));
    const y = monday.getFullYear();
    const m = String(monday.getMonth() + 1).padStart(2, "0");
    const d = String(monday.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

export default function ReportModal({
    show,
    report,
    meta,
    userRole,
    onClose,
    apiPrefix = "/api",
}) {
    const [formData, setFormData] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState(
        "GENERATING REPORT...",
    );
    const [confirmConfig, setConfirmConfig] = useState({ show: false });

    const defaultSchoolYear =
        meta?.active_setting?.school_year ||
        meta?.school_years?.[0] ||
        `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;

    const buildInitialForm = (reportKey) => {
        const today = getTodayIso();
        const monthStart = getMonthStartIso();
        const settingStart = meta?.active_setting?.start_date || monthStart;
        const settingEnd = meta?.active_setting?.end_date || today;

        const base = {
            school_year: defaultSchoolYear,
            report_type: "overview",
            layout: "grouped",
            term: "all",
            grade_level: "all",
            strand_id: reportKey === "curriculum-checklist" ? "all" : "",
            section_id: "",
            status: "all",
            learning_modality: "all",
            slot_status: "all",
            check_mode: "both",
            missing_doc: "all",
            start_date:
                reportKey === "enrollment-trend" ? settingStart : monthStart,
            end_date: reportKey === "enrollment-trend" ? settingEnd : today,
            document_type: "",
            user_id: "",
            grouping: "daily",
            role: "all",
            verification: "all",
            action: "",
            system_status: "all",
            registrar_name: "",
        };

        return base;
    };

    useEffect(() => {
        if (show && report) {
            setFormData(buildInitialForm(report.key));
            setConfirmConfig({ show: false });
        }
    }, [show, report, meta]);

    const filteredSections = useMemo(() => {
        const sections = Array.isArray(meta?.sections) ? meta.sections : [];
        return sections.filter((sec) => {
            const matchStrand =
                !formData.strand_id || sec.strand_id === formData.strand_id;
            const matchGrade =
                !formData.grade_level ||
                formData.grade_level === "all" ||
                String(sec.grade_level) === String(formData.grade_level);
            return matchStrand && matchGrade;
        });
    }, [meta?.sections, formData.strand_id, formData.grade_level]);

    const handleChange = (e) => {
        const { name, value } = e.target;

        if (
            name === "end_date" &&
            value &&
            formData.start_date &&
            value < formData.start_date
        ) {
            Toast.fire({
                icon: "warning",
                title: "End date cannot be earlier than the start date.",
            });
            return;
        }

        setFormData((prev) => {
            const next = { ...prev, [name]: value };

            if (
                name === "start_date" &&
                value &&
                prev.end_date &&
                value > prev.end_date
            ) {
                next.end_date = value;
            }

            if (
                (name === "strand_id" || name === "grade_level") &&
                report?.key === "incomplete-requirements"
            ) {
                next.section_id = "";
            }
            return next;
        });
    };

    const applyDatePreset = (preset) => {
        const today = getTodayIso();
        if (preset === "today") {
            setFormData((prev) => ({
                ...prev,
                start_date: today,
                end_date: today,
            }));
        } else if (preset === "week") {
            setFormData((prev) => ({
                ...prev,
                start_date: getWeekStartIso(),
                end_date: today,
            }));
        } else if (preset === "month") {
            setFormData((prev) => ({
                ...prev,
                start_date: getMonthStartIso(),
                end_date: today,
            }));
        } else if (preset === "enrollment" && meta?.active_setting) {
            setFormData((prev) => ({
                ...prev,
                start_date:
                    meta.active_setting.start_date || getMonthStartIso(),
                end_date: meta.active_setting.end_date || today,
            }));
        }
    };

    const handleSafeClose = () => {
        setConfirmConfig({
            show: true,
            title: "CANCEL EXPORT?",
            message:
                "Are you sure you want to close? Any selected report filters will be reset.",
            confirmText: "YES, CLOSE IT",
            confirmColor: "#F4D03F",
            iconClass: "bi-question-circle-fill",
            actionType: "close",
        });
    };

    const validateBeforeGenerate = () => {
        if (report.needsSchoolYear && !formData.school_year) {
            Toast.fire({
                icon: "warning",
                title: "Please select a School Year.",
            });
            return false;
        }

        if (report.needsDateRange) {
            if (!formData.start_date || !formData.end_date) {
                Toast.fire({
                    icon: "warning",
                    title: "Please select both start date and end date.",
                });
                return false;
            }
            if (formData.end_date < formData.start_date) {
                Toast.fire({
                    icon: "warning",
                    title: "End date must be the same as or later than the start date.",
                });
                return false;
            }
        }

        return true;
    };

    const promptGenerate = (format) => {
        if (!validateBeforeGenerate()) return;

        const isPdf = format === "pdf";
        setConfirmConfig({
            show: true,
            title: isPdf ? "EXPORT PDF?" : "EXPORT CSV?",
            message: (
                <>
                    Generate <strong>{report.title.toUpperCase()}</strong> as{" "}
                    <strong>
                        {isPdf ? "PDF Document" : "CSV Spreadsheet"}
                    </strong>
                    ?
                </>
            ),
            confirmText: "YES, EXPORT IT",
            confirmColor: isPdf ? "#F96E5B" : "#55efc4",
            iconClass: isPdf ? "bi-filetype-pdf" : "bi-filetype-csv",
            actionType: format,
        });
    };

    const buildPayload = () => {
        const cleanNullable = (val) => (!val || val === "all" ? null : val);

        const registrar = formData.registrar_name?.trim() || null;

        switch (report.key) {
            case "student-summary":
                return {
                    school_year: formData.school_year,
                    report_type: formData.report_type,
                    term: formData.term,
                    grade_level: formData.grade_level,
                    strand_id: cleanNullable(formData.strand_id),
                    registrar_name: registrar,
                };
            case "school-masterlist":
                return {
                    school_year: formData.school_year,
                    layout: formData.layout,
                    term: formData.term,
                    grade_level: formData.grade_level,
                    strand_id: cleanNullable(formData.strand_id),
                    status: formData.status,
                    learning_modality: formData.learning_modality,
                    registrar_name: registrar,
                };
            case "section-capacity":
                return {
                    grade_level: formData.grade_level,
                    strand_id: cleanNullable(formData.strand_id),
                    slot_status: formData.slot_status,
                    registrar_name: registrar,
                };
            case "incomplete-requirements":
                return {
                    school_year: formData.school_year,
                    check_mode: formData.check_mode,
                    grade_level: formData.grade_level,
                    strand_id: cleanNullable(formData.strand_id),
                    section_id: cleanNullable(formData.section_id),
                    status: formData.status,
                    missing_doc: formData.missing_doc,
                    registrar_name: registrar,
                };
            case "document-requests":
                return {
                    start_date: formData.start_date,
                    end_date: formData.end_date,
                    status: formData.status,
                    document_type: cleanNullable(formData.document_type),
                    user_id: cleanNullable(formData.user_id),
                    registrar_name: registrar,
                };
            case "curriculum-checklist":
                return {
                    strand_id: formData.strand_id || "all",
                    grade_level: formData.grade_level,
                    term: formData.term,
                    registrar_name: registrar,
                };
            case "enrollment-trend":
                return {
                    school_year: formData.school_year,
                    start_date: formData.start_date,
                    end_date: formData.end_date,
                    grouping: formData.grouping,
                    grade_level: formData.grade_level,
                    strand_id: cleanNullable(formData.strand_id),
                    registrar_name: registrar,
                };
            case "user-accounts":
                return {
                    role: formData.role,
                    status: formData.status,
                    verification: formData.verification,
                    registrar_name: registrar,
                };
            case "staff-activity":
                return {
                    start_date: formData.start_date,
                    end_date: formData.end_date,
                    role: formData.role,
                    action: cleanNullable(formData.action),
                    registrar_name: registrar,
                };
            case "system-health":
                return {
                    start_date: formData.start_date,
                    end_date: formData.end_date,
                    system_status: formData.system_status,
                    registrar_name: registrar,
                };
            default:
                return {};
        }
    };

    const parseErrorMessage = async (error, fallbackMessage) => {
        const status = error.response?.status;

        if (error.response?.data instanceof Blob) {
            try {
                const text = await error.response.data.text();
                const parsed = JSON.parse(text);
                if (status === 422 && parsed.errors) {
                    return Object.values(parsed.errors).flat().join("\n");
                }
                if (parsed.message) {
                    return parsed.message;
                }
            } catch {}
        }

        if (status === 429) {
            return (
                error.response?.data?.message ||
                "Too many report requests. Please wait a moment and try again."
            );
        }

        if (status === 403) {
            return (
                error.response?.data?.message ||
                "Unauthorized Access. You do not have permission for this report."
            );
        }

        if (status === 422 && error.response?.data?.errors) {
            return Object.values(error.response.data.errors).flat().join("\n");
        }

        if (error.response?.data?.message) {
            return error.response.data.message;
        }

        return fallbackMessage;
    };

    const executePdf = async () => {
        setConfirmConfig({ show: false });
        setLoadingMessage("GENERATING PDF REPORT...");
        setIsLoading(true);

        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");

        try {
            const res = await axios.post(
                `${apiPrefix}/reports/${report.key}/pdf`,
                buildPayload(),
                {
                    headers: { Authorization: `Bearer ${token}` },
                },
            );

            if (res.data?.url) {
                const link = document.createElement("a");
                link.href = res.data.url;
                document.body.appendChild(link);
                link.click();
                link.remove();
            }

            Toast.fire({
                icon: "success",
                title:
                    res.data?.message || "PDF report generated successfully!",
            });
            onClose();
        } catch (error) {
            const msg = await parseErrorMessage(
                error,
                "Failed to generate PDF report.",
            );
            Toast.fire({
                icon: error.response?.status === 422 ? "warning" : "error",
                title: msg,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const executeCsv = async () => {
        setConfirmConfig({ show: false });
        setLoadingMessage("EXPORTING CSV REPORT...");
        setIsLoading(true);

        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");

        try {
            const res = await axios.post(
                `${apiPrefix}/reports/${report.key}/csv`,
                buildPayload(),
                {
                    headers: { Authorization: `Bearer ${token}` },
                    responseType: "blob",
                },
            );

            const now = new Date();
            const pad = (n) => String(n).padStart(2, "0");
            const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

            const formattedSlug = report.key
                .split("-")
                .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                .join("");

            const disposition = res.headers["content-disposition"];
            let fileName = `${formattedSlug}_${timestamp}.csv`;
            if (disposition) {
                const match = disposition.match(/filename="?([^"]+)"?/);
                if (match && match[1]) {
                    fileName = match[1];
                }
            }

            const blob = new Blob([res.data], {
                type: "text/csv;charset=utf-8;",
            });
            const downloadUrl = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = downloadUrl;
            link.setAttribute("download", fileName);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(downloadUrl);

            Toast.fire({
                icon: "success",
                title: "CSV report exported successfully!",
            });
            onClose();
        } catch (error) {
            const msg = await parseErrorMessage(
                error,
                "Failed to export CSV report.",
            );
            Toast.fire({
                icon: error.response?.status === 422 ? "warning" : "error",
                title: msg,
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleConfirmAction = () => {
        if (confirmConfig.actionType === "pdf") {
            executePdf();
        } else if (confirmConfig.actionType === "csv") {
            executeCsv();
        } else {
            setConfirmConfig({ show: false });
            onClose();
        }
    };

    if (!show || !report) return null;

    const strands = Array.isArray(meta?.strands) ? meta.strands : [];
    const schoolYears = Array.isArray(meta?.school_years)
        ? meta.school_years
        : [defaultSchoolYear];
    const documentTypes = Array.isArray(meta?.document_types)
        ? meta.document_types
        : [];
    const staffUsers = Array.isArray(meta?.staff_users) ? meta.staff_users : [];
    const activityActions = Array.isArray(meta?.activity_actions)
        ? meta.activity_actions
        : [];

    const renderDatePresets = () => {
        const today = getTodayIso();
        const weekStart = getWeekStartIso();
        const monthStart = getMonthStartIso();
        const enrollmentStart = meta?.active_setting?.start_date;
        const enrollmentEnd = meta?.active_setting?.end_date;

        const presets = [
            {
                key: "today",
                label: "TODAY",
                isActive:
                    formData.start_date === today &&
                    formData.end_date === today,
            },
            {
                key: "week",
                label: "THIS WEEK",
                isActive:
                    formData.start_date === weekStart &&
                    formData.end_date === today,
            },
            {
                key: "month",
                label: "THIS MONTH",
                isActive:
                    formData.start_date === monthStart &&
                    formData.end_date === today,
            },
            ...(enrollmentStart && enrollmentEnd
                ? [
                      {
                          key: "enrollment",
                          label: "ACTIVE ENROLLMENT PERIOD",
                          isActive:
                              formData.start_date === enrollmentStart &&
                              formData.end_date === enrollmentEnd,
                      },
                  ]
                : []),
        ];

        return (
            <div className="d-flex flex-wrap align-items-center gap-2 mt-2">
                <span
                    className="d-inline-flex align-items-center text-dark me-1"
                    title="Quick Date Presets"
                >
                    <i className="bi bi-calendar-range-fill small"></i> :
                </span>

                {presets.map((preset) => (
                    <button
                        key={preset.key}
                        type="button"
                        className={`badge rounded-0 border border-dark px-2 py-1 font-monospace btn-action-retro ${
                            preset.isActive
                                ? "bg-dark text-warning"
                                : "bg-white text-dark"
                        }`}
                        style={{
                            cursor: isLoading ? "not-allowed" : "pointer",
                            fontSize: "0.65rem",
                        }}
                        onClick={() => applyDatePreset(preset.key)}
                        disabled={isLoading}
                    >
                        {preset.label}
                    </button>
                ))}
            </div>
        );
    };

    const renderSchoolYearSelect = () => (
        <div className="col-md-6">
            <label className="form-label small fw-bold font-monospace">
                <i className="bi bi-calendar-date-fill me-1"></i> SCHOOL YEAR{" "}
                <span className="text-danger ms-1">*</span>
            </label>
            <select
                name="school_year"
                className="form-control border-dark fw-bold font-monospace text-center"
                value={formData.school_year || ""}
                onChange={handleChange}
                disabled={isLoading}
            >
                {schoolYears.map((sy) => (
                    <option key={sy} value={sy}>
                        {sy}
                        {meta?.active_setting?.school_year === sy
                            ? " (Active)"
                            : ""}
                    </option>
                ))}
            </select>
        </div>
    );

    const renderDateRangeInputs = () => (
        <div className="col-12">
            <div className="row g-3">
                <div className="col-md-6">
                    <label className="form-label small fw-bold font-monospace">
                        <i className="bi bi-calendar-check-fill me-1"></i> START
                        DATE <span className="text-danger ms-1">*</span>
                    </label>
                    <input
                        type="date"
                        name="start_date"
                        className="form-control border-dark font-monospace text-center fw-bold"
                        value={formData.start_date || ""}
                        max={formData.end_date || undefined}
                        onChange={handleChange}
                        required
                        disabled={isLoading}
                    />
                </div>
                <div className="col-md-6">
                    <label className="form-label small fw-bold font-monospace">
                        <i className="bi bi-calendar-x-fill me-1"></i> END DATE{" "}
                        <span className="text-danger ms-1">*</span>
                    </label>
                    <input
                        type="date"
                        name="end_date"
                        className="form-control border-dark font-monospace text-center fw-bold"
                        value={formData.end_date || ""}
                        min={formData.start_date || undefined}
                        onChange={handleChange}
                        required
                        disabled={isLoading}
                    />
                </div>
            </div>
            {renderDatePresets()}
        </div>
    );

    const renderGradeSelect = () => (
        <div className="col-md-4">
            <label className="form-label small fw-bold font-monospace">
                <i className="bi bi-bar-chart-steps me-1"></i> GRADE LEVEL
            </label>
            <select
                name="grade_level"
                className="form-control border-dark fw-bold font-monospace text-center"
                value={formData.grade_level || "all"}
                onChange={handleChange}
                disabled={isLoading}
            >
                <option value="all">All Grade Levels</option>
                <option value="11">Grade 11</option>
                <option value="12">Grade 12</option>
            </select>
        </div>
    );

    const renderTermSelect = () => (
        <div className="col-md-4">
            <label className="form-label small fw-bold font-monospace">
                <i className="bi bi-clock-fill me-1"></i> TERM
            </label>
            <select
                name="term"
                className="form-control border-dark fw-bold font-monospace text-center"
                value={formData.term || "all"}
                onChange={handleChange}
                disabled={isLoading}
            >
                <option value="all">All Terms</option>
                <option value="1st">1st Term</option>
                <option value="2nd">2nd Term</option>
                <option value="3rd">3rd Term</option>
            </select>
        </div>
    );

    const renderStrandSelect = (includeCore = false, colClass = "col-md-4") => (
        <div className={colClass}>
            <label className="form-label small fw-bold font-monospace">
                <i className="bi bi-journal-text me-1"></i> STRAND
            </label>
            <select
                name="strand_id"
                className="form-control border-dark fw-bold font-monospace"
                value={formData.strand_id ?? ""}
                onChange={handleChange}
                disabled={isLoading}
            >
                <option value={includeCore ? "all" : ""}>All Strands</option>
                {includeCore && (
                    <option value="core">Core / Shared Subjects Only</option>
                )}
                {strands.map((s) => (
                    <option key={s.id} value={s.id}>
                        {s.code}
                        {s.description ? ` - ${s.description}` : ""}
                    </option>
                ))}
            </select>
        </div>
    );

    const renderStudentStatusSelect = (colClass = "col-md-6") => (
        <div className={colClass}>
            <label className="form-label small fw-bold font-monospace">
                <i className="bi bi-activity me-1"></i> STUDENT STATUS
            </label>
            <select
                name="status"
                className="form-control border-dark fw-bold font-monospace text-center"
                value={formData.status || "all"}
                onChange={handleChange}
                disabled={isLoading}
            >
                <option value="all">All Statuses</option>
                <option value="enrolled">Enrolled</option>
                <option value="pending">Pending</option>
                <option value="on hold">On Hold</option>
                <option value="graduate">Graduate</option>
                <option value="drop out">Drop Out</option>
                <option value="released">Released</option>
            </select>
        </div>
    );

    const renderUserRoleSelect = () => (
        <div className="col-md-4">
            <label className="form-label small fw-bold font-monospace">
                <i className="bi bi-shield-lock-fill me-1"></i> USER ROLE
            </label>
            <select
                name="role"
                className="form-control border-dark fw-bold font-monospace text-center"
                value={formData.role || "all"}
                onChange={handleChange}
                disabled={isLoading}
            >
                <option value="all">
                    {userRole === "admin"
                        ? "All Roles"
                        : "Head & Staff (Scoped)"}
                </option>
                {userRole === "admin" && <option value="admin">Admin</option>}
                <option value="head">Head</option>
                <option value="staff">Staff</option>
            </select>
        </div>
    );

    return (
        <>
            <div
                className="modal-backdrop fade show"
                style={{ zIndex: 1045 }}
            ></div>
            <div
                className="modal fade show d-block"
                tabIndex="-1"
                style={{ zIndex: 1050, overflowY: "auto" }}
            >
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content card-retro border-2 border-dark shadow">
                        <div
                            className="modal-header border-bottom border-dark text-white"
                            style={{ backgroundColor: report.color }}
                        >
                            <h5 className="modal-title fw-bold font-monospace text-uppercase">
                                <i className={`bi ${report.icon} me-2`}></i>
                                {report.title}
                            </h5>
                            <button
                                type="button"
                                className="btn-close btn-close-white"
                                onClick={handleSafeClose}
                                disabled={isLoading}
                            ></button>
                        </div>

                        <div className="modal-body bg-light p-4">
                            <p className="font-monospace small text-muted mb-3">
                                <i className="bi bi-info-circle-fill me-1 text-dark"></i>
                                {report.desc}
                            </p>

                            <div className="card border-2 border-dark mb-3">
                                <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace small">
                                    <i className="bi bi-funnel-fill me-2"></i>
                                    REPORT PARAMETERS &amp; FILTERS
                                </div>
                                <div className="card-body">
                                    <div className="row g-3">
                                        {/* #1 STUDENT SUMMARY */}
                                        {report.key === "student-summary" && (
                                            <>
                                                {renderSchoolYearSelect()}
                                                <div className="col-md-6">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-file-earmark-bar-graph-fill me-1"></i>{" "}
                                                        REPORT TYPE{" "}
                                                        <span className="text-danger ms-1">
                                                            *
                                                        </span>
                                                    </label>
                                                    <select
                                                        name="report_type"
                                                        className="form-control border-dark fw-bold font-monospace"
                                                        value={
                                                            formData.report_type ||
                                                            "overview"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="overview">
                                                            All-Status Overview
                                                        </option>
                                                        <option value="enrolled">
                                                            Officially Enrolled
                                                        </option>
                                                        <option value="pending">
                                                            Pending Applications
                                                        </option>
                                                        <option value="on hold">
                                                            On Hold Students
                                                        </option>
                                                        <option value="drop out">
                                                            Drop Out Students
                                                        </option>
                                                        <option value="graduate">
                                                            Official Graduates
                                                        </option>
                                                        <option value="released">
                                                            Released Students
                                                        </option>
                                                    </select>
                                                </div>
                                                {renderTermSelect()}
                                                {renderGradeSelect()}
                                                {renderStrandSelect()}
                                            </>
                                        )}

                                        {/* #2 COMPLETE MASTERLIST */}
                                        {report.key === "school-masterlist" && (
                                            <>
                                                {renderSchoolYearSelect()}
                                                <div className="col-md-6">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-layout-text-window-reverse me-1"></i>{" "}
                                                        MASTERLIST LAYOUT{" "}
                                                        <span className="text-danger ms-1">
                                                            *
                                                        </span>
                                                    </label>
                                                    <select
                                                        name="layout"
                                                        className="form-control border-dark fw-bold font-monospace"
                                                        value={
                                                            formData.layout ||
                                                            "grouped"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="grouped">
                                                            Grouped by Section
                                                        </option>
                                                        <option value="flat">
                                                            Flat LIS-Ready Table
                                                        </option>
                                                    </select>
                                                </div>
                                                {renderTermSelect()}
                                                {renderGradeSelect()}
                                                {renderStrandSelect()}
                                                {renderStudentStatusSelect(
                                                    "col-md-6",
                                                )}
                                                <div className="col-md-6">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-laptop-fill me-1"></i>{" "}
                                                        LEARNING MODALITY
                                                    </label>
                                                    <select
                                                        name="learning_modality"
                                                        className="form-control border-dark fw-bold font-monospace"
                                                        value={
                                                            formData.learning_modality ||
                                                            "all"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="all">
                                                            All Modalities
                                                        </option>
                                                        <option value="Face-to-Face">
                                                            Face-to-Face
                                                        </option>
                                                        <option value="Modular">
                                                            Modular
                                                        </option>
                                                    </select>
                                                </div>
                                            </>
                                        )}

                                        {/* #3 SECTION CAPACITY */}
                                        {report.key === "section-capacity" && (
                                            <>
                                                {renderGradeSelect()}
                                                {renderStrandSelect()}
                                                <div className="col-md-4">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-pie-chart-fill me-1"></i>{" "}
                                                        SLOT STATUS
                                                    </label>
                                                    <select
                                                        name="slot_status"
                                                        className="form-control border-dark fw-bold font-monospace"
                                                        value={
                                                            formData.slot_status ||
                                                            "all"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="all">
                                                            All Sections
                                                        </option>
                                                        <option value="full">
                                                            Full (100%)
                                                        </option>
                                                        <option value="near_full">
                                                            Near Full (85%–99%)
                                                        </option>
                                                        <option value="open">
                                                            Open (&lt; 85%)
                                                        </option>
                                                    </select>
                                                </div>
                                            </>
                                        )}

                                        {/* #4 INCOMPLETE REQUIREMENTS */}
                                        {report.key ===
                                            "incomplete-requirements" && (
                                            <>
                                                {renderSchoolYearSelect()}
                                                <div className="col-md-6">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-clipboard-check-fill me-1"></i>{" "}
                                                        AUDIT CHECK MODE{" "}
                                                        <span className="text-danger ms-1">
                                                            *
                                                        </span>
                                                    </label>
                                                    <select
                                                        name="check_mode"
                                                        className="form-control border-dark fw-bold font-monospace"
                                                        value={
                                                            formData.check_mode ||
                                                            "both"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="both">
                                                            Digital &amp; Hard
                                                            Copies
                                                        </option>
                                                        <option value="digital">
                                                            Digital Uploads Only
                                                        </option>
                                                        <option value="hard_copy">
                                                            Hard Copies Only
                                                        </option>
                                                    </select>
                                                </div>
                                                {renderGradeSelect()}
                                                {renderStrandSelect()}
                                                <div className="col-md-4">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-diagram-3-fill me-1"></i>{" "}
                                                        SECTION
                                                    </label>
                                                    <select
                                                        name="section_id"
                                                        className="form-control border-dark fw-bold font-monospace text-center"
                                                        value={
                                                            formData.section_id ||
                                                            ""
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="">
                                                            All Sections
                                                        </option>
                                                        {filteredSections.map(
                                                            (sec) => (
                                                                <option
                                                                    key={sec.id}
                                                                    value={
                                                                        sec.id
                                                                    }
                                                                >
                                                                    {sec.name}{" "}
                                                                    (G
                                                                    {
                                                                        sec.grade_level
                                                                    }
                                                                    )
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </div>
                                                {renderStudentStatusSelect(
                                                    "col-md-6",
                                                )}
                                                <div className="col-md-6">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-file-earmark-x-fill me-1"></i>{" "}
                                                        SPECIFIC MISSING DOC
                                                    </label>
                                                    <select
                                                        name="missing_doc"
                                                        className="form-control border-dark fw-bold font-monospace"
                                                        value={
                                                            formData.missing_doc ||
                                                            "all"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="all">
                                                            Any Missing Document
                                                        </option>
                                                        <option value="psa">
                                                            PSA Birth
                                                            Certificate
                                                        </option>
                                                        <option value="form_137">
                                                            Form 137 / SF10
                                                        </option>
                                                        <option value="good_moral">
                                                            Certificate of Good
                                                            Moral
                                                        </option>
                                                        <option value="diploma">
                                                            Grade 10 Diploma
                                                        </option>
                                                        <option value="form_138">
                                                            Report Card (F138)
                                                        </option>
                                                        <option value="photo_2x2">
                                                            2x2 Picture
                                                        </option>
                                                        <option value="saf_annex_e_g11">
                                                            SAF Annex E &amp; F
                                                            (G11 Hard Copy)
                                                        </option>
                                                        <option value="saf_annex_e_g12">
                                                            SAF Annex E &amp; F
                                                            (G12 Hard Copy)
                                                        </option>
                                                    </select>
                                                </div>
                                            </>
                                        )}

                                        {/* #5 DOCUMENT REQUESTS */}
                                        {report.key === "document-requests" && (
                                            <>
                                                {renderDateRangeInputs()}
                                                <div className="col-md-4">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-activity me-1"></i>{" "}
                                                        REQUEST STATUS
                                                    </label>
                                                    <select
                                                        name="status"
                                                        className="form-control border-dark fw-bold font-monospace text-center"
                                                        value={
                                                            formData.status ||
                                                            "all"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="all">
                                                            All Statuses
                                                        </option>
                                                        <option value="pending">
                                                            Pending
                                                        </option>
                                                        <option value="released">
                                                            Released
                                                        </option>
                                                    </select>
                                                </div>
                                                <div className="col-md-4">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-file-earmark-text-fill me-1"></i>{" "}
                                                        DOCUMENT TYPE
                                                    </label>
                                                    <select
                                                        name="document_type"
                                                        className="form-control border-dark fw-bold font-monospace"
                                                        value={
                                                            formData.document_type ||
                                                            ""
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="">
                                                            All Document Types
                                                        </option>
                                                        {documentTypes.map(
                                                            (dt) => (
                                                                <option
                                                                    key={dt}
                                                                    value={dt}
                                                                >
                                                                    {dt}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </div>
                                                <div className="col-md-4">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-person-check-fill me-1"></i>{" "}
                                                        PROCESSED BY
                                                    </label>
                                                    <select
                                                        name="user_id"
                                                        className="form-control border-dark fw-bold font-monospace"
                                                        value={
                                                            formData.user_id ||
                                                            ""
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="">
                                                            All Staff / Head
                                                        </option>
                                                        {staffUsers.map((u) => (
                                                            <option
                                                                key={u.id}
                                                                value={u.id}
                                                            >
                                                                {u.full_name} (
                                                                {u.role.toUpperCase()}
                                                                )
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </>
                                        )}

                                        {/* #6 CURRICULUM CHECKLIST */}
                                        {report.key ===
                                            "curriculum-checklist" && (
                                            <>
                                                {renderStrandSelect(
                                                    true,
                                                    "col-md-4",
                                                )}
                                                {renderGradeSelect()}
                                                {renderTermSelect()}
                                            </>
                                        )}

                                        {/* #7 ENROLLMENT TREND */}
                                        {report.key === "enrollment-trend" && (
                                            <>
                                                {renderSchoolYearSelect()}
                                                <div className="col-md-6">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-graph-up me-1"></i>{" "}
                                                        TREND GROUPING{" "}
                                                        <span className="text-danger ms-1">
                                                            *
                                                        </span>
                                                    </label>
                                                    <select
                                                        name="grouping"
                                                        className="form-control border-dark fw-bold font-monospace text-center"
                                                        value={
                                                            formData.grouping ||
                                                            "daily"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="daily">
                                                            Daily Intake
                                                        </option>
                                                        <option value="weekly">
                                                            Weekly Intake
                                                        </option>
                                                    </select>
                                                </div>
                                                {renderDateRangeInputs()}
                                                {renderGradeSelect()}
                                                {renderStrandSelect(
                                                    false,
                                                    "col-md-8",
                                                )}
                                            </>
                                        )}

                                        {/* #8 USER ACCOUNTS AUDIT */}
                                        {report.key === "user-accounts" && (
                                            <>
                                                {renderUserRoleSelect()}
                                                <div className="col-md-4">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-activity me-1"></i>{" "}
                                                        ACCOUNT STATUS
                                                    </label>
                                                    <select
                                                        name="status"
                                                        className="form-control border-dark fw-bold font-monospace text-center"
                                                        value={
                                                            formData.status ||
                                                            "all"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="all">
                                                            All Statuses
                                                        </option>
                                                        <option value="active">
                                                            Active
                                                        </option>
                                                        <option value="inactive">
                                                            Inactive
                                                        </option>
                                                    </select>
                                                </div>
                                                <div className="col-md-4">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-envelope-check-fill me-1"></i>{" "}
                                                        EMAIL VERIFICATION
                                                    </label>
                                                    <select
                                                        name="verification"
                                                        className="form-control border-dark fw-bold font-monospace text-center"
                                                        value={
                                                            formData.verification ||
                                                            "all"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="all">
                                                            All Accounts
                                                        </option>
                                                        <option value="verified">
                                                            Verified Only
                                                        </option>
                                                        <option value="unverified">
                                                            Unverified Only
                                                        </option>
                                                    </select>
                                                </div>
                                            </>
                                        )}

                                        {/* #9 STAFF ACTIVITY SUMMARY */}
                                        {report.key === "staff-activity" && (
                                            <>
                                                {renderDateRangeInputs()}
                                                {renderUserRoleSelect()}
                                                <div className="col-md-8">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-lightning-charge-fill me-1"></i>{" "}
                                                        ACTION TYPE
                                                    </label>
                                                    <select
                                                        name="action"
                                                        className="form-control border-dark fw-bold font-monospace"
                                                        value={
                                                            formData.action ||
                                                            ""
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="">
                                                            All Actions
                                                        </option>
                                                        {activityActions.map(
                                                            (act) => (
                                                                <option
                                                                    key={act}
                                                                    value={act}
                                                                >
                                                                    {act.toUpperCase()}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </div>
                                            </>
                                        )}

                                        {/* #10 SYSTEM HEALTH */}
                                        {report.key === "system-health" && (
                                            <>
                                                {renderDateRangeInputs()}
                                                <div className="col-md-6">
                                                    <label className="form-label small fw-bold font-monospace">
                                                        <i className="bi bi-hdd-stack-fill me-1"></i>{" "}
                                                        SYSTEM STATUS FILTER
                                                    </label>
                                                    <select
                                                        name="system_status"
                                                        className="form-control border-dark fw-bold font-monospace text-center"
                                                        value={
                                                            formData.system_status ||
                                                            "all"
                                                        }
                                                        onChange={handleChange}
                                                        disabled={isLoading}
                                                    >
                                                        <option value="all">
                                                            All Statuses
                                                        </option>
                                                        <option value="processing">
                                                            Processing
                                                        </option>
                                                        <option value="done">
                                                            Done
                                                        </option>
                                                    </select>
                                                </div>
                                                <div className="col-md-6 d-flex align-items-end">
                                                    <small className="text-muted font-monospace">
                                                        <i className="bi bi-recycle me-1"></i>
                                                        Recycle Bin module
                                                        counts are captured as a
                                                        live real-time snapshot.
                                                    </small>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="card border-2 border-dark">
                                <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace small">
                                    <i className="bi bi-pen-fill me-2"></i>
                                    PDF SIGNATORY
                                </div>
                                <div className="card-body">
                                    <label className="form-label small fw-bold font-monospace">
                                        <i className="bi bi-person-badge-fill me-1"></i>{" "}
                                        SCHOOL REGISTRAR / HEAD NAME
                                    </label>
                                    <input
                                        type="text"
                                        name="registrar_name"
                                        className="form-control border-dark text-uppercase font-monospace fw-bold"
                                        placeholder="e.g., MARIA CLARA DE LOS SANTOS (Leave blank for N/A)"
                                        value={formData.registrar_name || ""}
                                        onChange={handleChange}
                                        disabled={isLoading}
                                    />
                                    <small className="text-muted font-monospace d-block mt-1">
                                        Appears on the &ldquo;Noted / Certified
                                        Correct by&rdquo; signature line of
                                        exported PDFs.
                                    </small>
                                </div>
                            </div>

                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-4 pt-3 border-top border-dark">
                                <button
                                    type="button"
                                    className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                    onClick={handleSafeClose}
                                    disabled={isLoading}
                                >
                                    CANCEL
                                </button>

                                <div className="d-flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        className="btn border-2 border-dark fw-bold px-4 btn-press-retro text-dark font-monospace"
                                        style={{ backgroundColor: "#55efc4" }}
                                        onClick={() => promptGenerate("csv")}
                                        disabled={isLoading}
                                    >
                                        EXPORT CSV
                                    </button>

                                    <button
                                        type="button"
                                        className="btn border-2 border-dark fw-bold px-4 btn-press-retro text-dark font-monospace"
                                        style={{ backgroundColor: "#F96E5B" }}
                                        onClick={() => promptGenerate("pdf")}
                                        disabled={isLoading}
                                    >
                                        EXPORT PDF
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <ConfirmationModal
                {...confirmConfig}
                onCancel={() => setConfirmConfig({ show: false })}
                onConfirm={handleConfirmAction}
            />

            <Loading show={isLoading} message={loadingMessage} />
        </>
    );
}
