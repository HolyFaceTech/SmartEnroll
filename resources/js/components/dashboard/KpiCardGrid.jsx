import React from "react";
import { Link } from "react-router-dom";

function KpiCard({
    title,
    value,
    subtitle,
    badgeText,
    badgeStyle = {},
    icon,
    accentBg = "#3F9AAE",
    accentColor = "#FFFFFF",
    linkTo = null,
    linkLabel = null,
}) {
    return (
        <div className="col-12 col-sm-6 col-xl-4">
            <div className="card-retro bg-white h-100 p-3 d-flex flex-column justify-content-between">
                <div className="d-flex justify-content-between align-items-start gap-2">
                    <div className="min-w-0">
                        <p
                            className="mb-1 fw-bold font-monospace text-uppercase text-muted text-truncate"
                            style={{
                                fontSize: "0.73rem",
                                letterSpacing: "0.5px",
                            }}
                            title={title}
                        >
                            {title}
                        </p>
                        <h2
                            className="fw-900 mb-1 font-monospace text-dark"
                            style={{
                                textShadow: "1px 1px 0 #ddd",
                                lineHeight: 1.1,
                            }}
                        >
                            {value}
                        </h2>
                        {subtitle && (
                            <div className="small font-monospace text-muted fw-semibold">
                                {subtitle}
                            </div>
                        )}
                    </div>

                    <div
                        className="d-flex align-items-center justify-content-center border border-2 border-dark flex-shrink-0"
                        style={{
                            width: "48px",
                            height: "48px",
                            backgroundColor: accentBg,
                            color: accentColor,
                            borderRadius: "8px",
                            boxShadow: "3px 3px 0 #000",
                        }}
                    >
                        <i className={`bi ${icon} fs-4`}></i>
                    </div>
                </div>

                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3 pt-2 border-top border-dark">
                    {badgeText ? (
                        <span
                            className="badge rounded-0 border border-dark font-monospace btn-action-retro"
                            style={{ fontSize: "0.7rem", ...badgeStyle }}
                        >
                            {badgeText}
                        </span>
                    ) : (
                        <span />
                    )}

                    {linkTo && linkLabel && (
                        <Link
                            type="button"
                            to={linkTo}
                            className="btn btn-link p-0 text-decoration-none fw-bold small font-monospace"
                            style={{ color: "#3F9AAE" }}
                        >
                            {linkLabel} &rarr;
                        </Link>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function KpiCardGrid({ kpis, role = "", capabilities = {} }) {
    if (!kpis) return null;

    const enrolled = kpis.enrolled || { count: 0, rate_pct: 0, g11: 0, g12: 0 };
    const pendingApps = kpis.pending_applications || { pending: 0, on_hold: 0 };
    const requests = kpis.document_requests || {
        pending_backlog: 0,
        submitted_in_range: 0,
        released_in_range: 0,
        fulfillment_rate_pct: 0,
    };
    const capacity = kpis.section_capacity || {
        total_sections: 0,
        total_capacity: 0,
        total_enrolled: 0,
        remaining_slots: 0,
        utilization_pct: 0,
        full_count: 0,
        near_full_count: 0,
        open_count: 0,
    };
    const compliance = kpis.requirements_compliance || {
        audited_count: 0,
        complete_count: 0,
        deficient_count: 0,
        deficiency_rate_pct: 0,
        top_missing_doc: null,
    };
    const demo = kpis.demographics || {
        male: 0,
        female: 0,
        f2f: 0,
        modular: 0,
    };

    const studentsLink = capabilities.can_manage_students
        ? `/${role}/students`
        : `/${role}/reports`;
    const requestsLink = capabilities.can_manage_requests
        ? `/${role}/requests`
        : `/${role}/reports`;
    const sectionsLink = capabilities.can_manage_sections
        ? `/${role}/sections`
        : `/${role}/reports`;
    const reportsLink = `/${role}/reports`;

    const capacityAccent =
        capacity.utilization_pct >= 95
            ? "#F96E5B"
            : capacity.utilization_pct >= 80
              ? "#F4D03F"
              : "#27ae60";

    const capacityTextColor =
        capacity.utilization_pct >= 80 && capacity.utilization_pct < 95
            ? "#000"
            : "#fff";

    return (
        <section
            className="mb-4"
            aria-label="Core Enrollment and Operations KPIs"
        >
            <div className="row g-3">
                <KpiCard
                    title="Officially Enrolled"
                    value={enrolled.count.toLocaleString()}
                    subtitle={`G11: ${enrolled.g11.toLocaleString()} • G12: ${enrolled.g12.toLocaleString()}`}
                    badgeText={`${enrolled.rate_pct}% OF ${kpis.total_students_in_scope.toLocaleString()} IN SCOPE`}
                    badgeStyle={{ backgroundColor: "#e3f5f8", color: "#000" }}
                    icon="bi-person-check-fill"
                    accentBg="#3F9AAE"
                    accentColor="#FFFFFF"
                    linkTo={studentsLink}
                    linkLabel={
                        capabilities.can_manage_students
                            ? "STUDENTS"
                            : "REPORTS"
                    }
                />

                <KpiCard
                    title="Pending Applications"
                    value={pendingApps.pending.toLocaleString()}
                    subtitle={`On Hold: ${pendingApps.on_hold.toLocaleString()} student(s)`}
                    badgeText={
                        pendingApps.pending > 0
                            ? "NEEDS EVALUATION"
                            : "ALL CAUGHT UP"
                    }
                    badgeStyle={{
                        backgroundColor:
                            pendingApps.pending > 0 ? "#F4D03F" : "#00b894",
                        color: "#000",
                    }}
                    icon="bi-hourglass-split"
                    accentBg="#F4D03F"
                    accentColor="#000000"
                    linkTo={studentsLink}
                    linkLabel={
                        capabilities.can_manage_students
                            ? "REVIEW QUEUE"
                            : "VIEW REPORT"
                    }
                />

                <KpiCard
                    title="Pending Doc Requests"
                    value={requests.pending_backlog.toLocaleString()}
                    subtitle={`In Range: ${requests.released_in_range} released / ${requests.submitted_in_range} submitted`}
                    badgeText={`FULFILLMENT: ${requests.fulfillment_rate_pct}%`}
                    badgeStyle={{ backgroundColor: "#f3e8ff", color: "#000" }}
                    icon="bi-envelope-paper-fill"
                    accentBg="#8e44ad"
                    accentColor="#FFFFFF"
                    linkTo={requestsLink}
                    linkLabel={
                        capabilities.can_manage_requests
                            ? "REQUESTS"
                            : "REPORTS"
                    }
                />

                <KpiCard
                    title="Section Slot Utilization"
                    value={`${capacity.utilization_pct}%`}
                    subtitle={`${capacity.total_enrolled.toLocaleString()} / ${capacity.total_capacity.toLocaleString()} slots (${capacity.remaining_slots.toLocaleString()} left)`}
                    badgeText={`${capacity.full_count} FULL • ${capacity.near_full_count} NEAR • ${capacity.open_count} OPEN`}
                    badgeStyle={{
                        backgroundColor:
                            capacity.full_count > 0 ? "#F96E5B" : "#d4edda",
                        color: capacity.full_count > 0 ? "#fff" : "#000",
                    }}
                    icon="bi-grid-3x3-gap-fill"
                    accentBg={capacityAccent}
                    accentColor={capacityTextColor}
                    linkTo={sectionsLink}
                    linkLabel={
                        capabilities.can_manage_sections
                            ? "SECTIONS"
                            : "REPORTS"
                    }
                />

                <KpiCard
                    title="Requirement Deficiencies"
                    value={compliance.deficient_count.toLocaleString()}
                    subtitle={
                        compliance.top_missing_doc
                            ? `Top Missing: ${compliance.top_missing_doc.label} (${compliance.top_missing_doc.count})`
                            : "All audited students are complete"
                    }
                    badgeText={`${compliance.deficiency_rate_pct}% DEFICIENCY RATE`}
                    badgeStyle={{
                        backgroundColor:
                            compliance.deficient_count > 0
                                ? "#ffe5d9"
                                : "#d4edda",
                        color: "#000",
                    }}
                    icon="bi-folder-x"
                    accentBg="#e67e22"
                    accentColor="#FFFFFF"
                    linkTo={reportsLink}
                    linkLabel="AUDIT REPORT"
                />

                <KpiCard
                    title="Modality & Gender (Enrolled)"
                    value={`${demo.f2f.toLocaleString()} / ${demo.modular.toLocaleString()}`}
                    subtitle={`Face-to-Face (${demo.f2f}) • Modular (${demo.modular})`}
                    badgeText={`MALE: ${demo.male} • FEMALE: ${demo.female}`}
                    badgeStyle={{
                        backgroundColor: "#2D3436",
                        color: "#F4D03F",
                    }}
                    icon="bi-people-fill"
                    accentBg="#79C9C5"
                    accentColor="#000000"
                    linkTo={reportsLink}
                    linkLabel="SUMMARY"
                />
            </div>
        </section>
    );
}
