import React, { useState, useEffect } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";

export default function StatusCheckModal({ show, initialLrn = "", onClose }) {
    const [lrn, setLrn] = useState(initialLrn);
    const [dob, setDob] = useState("");
    const [student, setStudent] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (show) {
            setLrn(initialLrn || "");
            setDob("");
            setStudent(null);
        }
    }, [show, initialLrn]);

    if (!show) return null;

    const handleVerifyStatus = async (e) => {
        e.preventDefault();
        if (lrn.length !== 12) {
            return Toast.fire({
                icon: "warning",
                title: "LRN must be exactly 12 digits.",
            });
        }
        if (!dob) {
            return Toast.fire({
                icon: "warning",
                title: "Please enter your Date of Birth.",
            });
        }

        setLoading(true);
        try {
            const res = await axios.post("/api/public/check-status", {
                lrn,
                date_of_birth: dob,
            });
            setStudent(res.data);
        } catch (error) {
            const msg =
                error.response?.status === 429
                    ? error.response?.data?.message ||
                      "Too many attempts. Please try again later."
                    : error.response?.data?.message ||
                      "Record not found. Please check your LRN and Date of Birth.";

            Toast.fire({
                icon: "error",
                title: msg,
            });
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setDob("");
        setStudent(null);
        onClose();
    };

    const getStatusColor = (status) => {
        const s = status?.toLowerCase();
        if (s === "enrolled") return "bg-success text-white";
        if (s === "on hold") return "bg-danger text-white";
        if (s === "graduate") return "bg-info text-dark";
        if (s === "drop out") return "bg-dark text-white";
        if (s === "released") return "bg-secondary text-white";
        return "bg-warning text-dark";
    };

    const fullName = student
        ? `${student.first_name || ""} ${student.middle_name || ""} ${student.last_name || ""} ${student.suffix || ""}`.trim()
        : "";

    const avatarUrl = student?.photo_url
        ? student.photo_url
        : `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName)}&background=random&color=fff&size=128`;

    const gradeLevel = student?.grade_level ? student.grade_level : "";
    const sectionName = student?.section?.name ? student.section.name : "N/A";
    const combinedGradeSection = `${gradeLevel} - ${sectionName}`;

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
                <div className="modal-dialog modal-dialog-centered">
                    <div className="modal-content card-retro border-2 border-dark shadow">
                        <div
                            className="modal-header border-bottom border-dark text-white"
                            style={{ backgroundColor: "var(--color-primary)" }}
                        >
                            <h5 className="modal-title fw-bold font-monospace">
                                <i className="bi bi-file-earmark-person-fill me-2"></i>
                                {student ? "STUDENT RECORD" : "VERIFY IDENTITY"}
                            </h5>
                            <button
                                type="button"
                                className="btn-close btn-close-white"
                                onClick={handleClose}
                                disabled={loading}
                            ></button>
                        </div>

                        <div className="modal-body bg-light">
                            {!student ? (
                                <form onSubmit={handleVerifyStatus}>
                                    <div className="card border-2 border-dark mb-4">
                                        <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                            <i className="bi bi-shield-lock-fill me-2"></i>{" "}
                                            SECURITY VERIFICATION
                                        </div>
                                        <div className="card-body row g-3">
                                            <div className="col-12">
                                                <p className="small text-muted font-monospace fst-italic mb-1">
                                                    Enter your Date of Birth to
                                                    confirm your identity and
                                                    view your enrollment status.
                                                </p>
                                            </div>
                                            <div className="col-12">
                                                <label className="form-label small fw-bold font-monospace">
                                                    <i className="bi bi-upc-scan me-1"></i>{" "}
                                                    LEARNER REFERENCE NO. (LRN){" "}
                                                    <span className="text-danger">
                                                        *
                                                    </span>
                                                </label>
                                                <input
                                                    type="text"
                                                    className="form-control border-dark font-monospace"
                                                    value={lrn}
                                                    onChange={(e) =>
                                                        setLrn(
                                                            e.target.value
                                                                .replace(
                                                                    /\D/g,
                                                                    "",
                                                                )
                                                                .slice(0, 12),
                                                        )
                                                    }
                                                    placeholder="12-digit LRN"
                                                    maxLength={12}
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div className="col-12">
                                                <label className="form-label small fw-bold font-monospace">
                                                    <i className="bi bi-calendar-date me-1"></i>{" "}
                                                    DATE OF BIRTH{" "}
                                                    <span className="text-danger">
                                                        *
                                                    </span>
                                                </label>
                                                <input
                                                    type="date"
                                                    className="form-control border-dark font-monospace"
                                                    value={dob}
                                                    onChange={(e) =>
                                                        setDob(e.target.value)
                                                    }
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="d-flex justify-content-end gap-2 pt-3 border-top border-dark">
                                        <button
                                            type="button"
                                            className="btn btn-outline-dark fw-bold px-4 btn-press-retro"
                                            onClick={handleClose}
                                            disabled={loading}
                                        >
                                            CANCEL
                                        </button>
                                        <button
                                            type="submit"
                                            className="btn btn-dark fw-bold px-4 btn-press-retro"
                                            disabled={loading}
                                        >
                                            <i className="bi bi-search me-2"></i>
                                            CHECK STATUS
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <>
                                    <div className="text-center mb-4 mt-2">
                                        <img
                                            src={avatarUrl}
                                            className="rounded-circle border border-dark border-2 mb-3 bg-white shadow-sm"
                                            style={{
                                                width: "80px",
                                                height: "80px",
                                                objectFit: "cover",
                                            }}
                                            alt="Avatar"
                                        />
                                        <h4
                                            className="fw-black text-dark mb-1 font-monospace text-uppercase"
                                            style={{ letterSpacing: "1px" }}
                                        >
                                            {fullName}
                                        </h4>
                                        <div className="mt-2 fw-bold font-monospace text-dark d-flex align-items-center justify-content-center mb-2">
                                            <i className="bi bi-person-vcard me-2"></i>{" "}
                                            STUDENT NUMBER:{" "}
                                            {student.student_number ? (
                                                <span className="text-primary fs-6 ms-1">
                                                    {student.student_number}
                                                </span>
                                            ) : (
                                                <span className="text-muted fst-italic ms-1">
                                                    --------
                                                </span>
                                            )}
                                        </div>
                                        <div
                                            className={`d-inline-block px-4 py-2 border border-2 border-dark font-monospace ${getStatusColor(student.status)}`}
                                            style={{
                                                boxShadow:
                                                    "4px 4px 0 rgba(0,0,0,0.2)",
                                                fontWeight: "bold",
                                                letterSpacing: "2px",
                                            }}
                                        >
                                            {student.status
                                                ? student.status.toUpperCase()
                                                : "PENDING"}
                                        </div>
                                    </div>

                                    <div className="card border-2 border-dark mb-4">
                                        <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                            <i className="bi bi-card-list me-2"></i>{" "}
                                            INFORMATION DETAILS
                                        </div>
                                        <div className="card-body p-3 bg-white">
                                            {[
                                                {
                                                    label: "LRN",
                                                    icon: "bi-upc-scan",
                                                    value: student.lrn,
                                                    color: "text-success",
                                                },
                                                {
                                                    label: "Strand",
                                                    icon: "bi-book-half",
                                                    value: student.strand?.code,
                                                    color: "text-primary",
                                                },
                                                {
                                                    label: "Grade & Section",
                                                    icon: "bi-people-fill",
                                                    value: combinedGradeSection,
                                                },
                                                {
                                                    label: "Term",
                                                    icon: "bi-calendar-event-fill",
                                                    value: student.term
                                                        ? `${student.term} Term`
                                                        : "",
                                                },
                                            ].map((row, idx, arr) => (
                                                <div
                                                    key={row.label}
                                                    className={`d-flex justify-content-between align-items-center py-3 ${idx !== arr.length - 1 ? "border-bottom border-dark border-1" : ""}`}
                                                    style={
                                                        idx !== arr.length - 1
                                                            ? {
                                                                  borderBottomStyle:
                                                                      "dashed",
                                                              }
                                                            : {}
                                                    }
                                                >
                                                    <span className="fw-bold text-muted small text-uppercase font-monospace">
                                                        <i
                                                            className={`bi ${row.icon} me-2`}
                                                        ></i>
                                                        {row.label}:
                                                    </span>
                                                    <span
                                                        className={`fw-bolder text-uppercase text-end font-monospace ${row.color || "text-dark"}`}
                                                        style={{
                                                            maxWidth: "60%",
                                                            wordBreak:
                                                                "break-word",
                                                        }}
                                                    >
                                                        {row.value}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="text-center mt-3">
                                        <p className="small text-muted mb-3 fst-italic font-monospace">
                                            * This is a system-generated student
                                            record
                                        </p>
                                    </div>

                                    <div className="d-flex justify-content-end gap-2 pt-3 border-top border-dark">
                                        <button
                                            type="button"
                                            className="btn btn-dark fw-bold px-4 btn-press-retro"
                                            onClick={handleClose}
                                        >
                                            CLOSE
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <Loading show={loading} message="VERIFYING RECORD..." />
        </>
    );
}
