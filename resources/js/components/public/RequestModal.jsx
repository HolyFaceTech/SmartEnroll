import React, { useState, useRef } from "react";
import axios from "axios";
import ReCAPTCHA from "react-google-recaptcha";
import Toast from "../../utils/toast";
import ConfirmationModal from "../shared/ConfirmationModal";
import Loading from "../../utils/Loading";

export default function RequestModal({ show, onClose, studentData }) {
    const recaptchaRef = useRef(null);
    const [loading, setLoading] = useState(false);

    const [selectedDocuments, setSelectedDocuments] = useState([]);
    const [otherDocument, setOtherDocument] = useState("");
    const [purpose, setPurpose] = useState("");
    const [captchaVal, setCaptchaVal] = useState(null);

    const [confirmConfig, setConfirmConfig] = useState({ show: false });

    const documentOptions = [
        { label: "Certificate of Enrollment", group: "3 Days Processing" },
        { label: "Certificate of Graduate", group: "3 Days Processing" },
        { label: "Copy of Grades", group: "3 Days Processing" },
        { label: "Certificate of Dismissal", group: "3 Days Processing" },
        { label: "Form 137", group: "7 Days Processing" },
        { label: "Good Moral Certificate", group: "7 Days Processing" },
        { label: "Others", group: "Custom" },
    ];

    const resetCaptcha = () => {
        recaptchaRef.current?.reset();
        setCaptchaVal(null);
    };

    const handleCheckboxChange = (docLabel) => {
        if (selectedDocuments.includes(docLabel)) {
            setSelectedDocuments(
                selectedDocuments.filter((doc) => doc !== docLabel),
            );
            if (docLabel === "Others") setOtherDocument("");
        } else {
            setSelectedDocuments([...selectedDocuments, docLabel]);
        }
    };

    const handleSafeClose = () => {
        setConfirmConfig({
            show: true,
            title: "CANCEL REQUEST?",
            message:
                "Are you sure you want to close? Any unsaved data will be lost.",
            confirmText: "YES, CLOSE IT",
            confirmColor: "#F4D03F",
            iconClass: "bi-question-circle-fill",
            isSubmitType: false,
        });
    };

    const handlePreSubmit = (e) => {
        e.preventDefault();
        if (selectedDocuments.length === 0) {
            return Toast.fire({
                icon: "warning",
                title: "Please select at least one document type.",
            });
        }
        if (selectedDocuments.includes("Others") && !otherDocument.trim()) {
            return Toast.fire({
                icon: "warning",
                title: "Please specify the other document.",
            });
        }
        if (!purpose.trim()) {
            return Toast.fire({
                icon: "warning",
                title: "Please state your purpose.",
            });
        }
        if (!captchaVal) {
            return Toast.fire({
                icon: "warning",
                title: "Please complete the CAPTCHA.",
            });
        }

        setConfirmConfig({
            show: true,
            title: "SUBMIT REQUEST?",
            message: "Are you sure you want to request these documents?",
            confirmText: "YES, SEND IT",
            confirmColor: "#F4D03F",
            iconClass: "bi-send-fill",
            isSubmitType: true,
        });
    };

    const handleFinalSubmit = async () => {
        setConfirmConfig({ show: false });
        setLoading(true);

        const finalDocsList = selectedDocuments.map((doc) =>
            doc === "Others" ? otherDocument.trim() : doc,
        );
        const finalType = finalDocsList.join(", ");

        try {
            const res = await axios.post("/api/public/submit-request", {
                lrn: studentData.lrn,
                verification_token: studentData.verification_token,
                type: finalType,
                purpose: purpose,
                recaptcha_token: captchaVal,
            });

            Toast.fire({
                icon: "success",
                title:
                    res.data.message || "Your document request has been saved.",
            });

            resetAndClose();
        } catch (error) {
            resetCaptcha();

            const msg =
                error.response?.status === 429
                    ? error.response?.data?.message ||
                      "Too many requests. Please try again in a minute."
                    : error.response?.data?.message ||
                      "Failed to submit request. Please try again.";

            Toast.fire({
                icon: "error",
                title: msg,
            });
        } finally {
            setLoading(false);
        }
    };

    const resetAndClose = () => {
        setSelectedDocuments([]);
        setOtherDocument("");
        setPurpose("");
        resetCaptcha();
        setConfirmConfig({ show: false });
        onClose();
    };

    const handleConfirmAction = () => {
        if (confirmConfig.isSubmitType) {
            handleFinalSubmit();
        } else {
            resetAndClose();
        }
    };

    if (!show || !studentData) return null;

    const fullName =
        studentData.full_name ||
        [
            studentData.first_name,
            studentData.middle_name,
            studentData.last_name,
            studentData.suffix,
        ]
            .filter(Boolean)
            .join(" ");

    const headerBgColor = "#F4D03F";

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
                            className="modal-header border-bottom border-dark text-dark"
                            style={{ backgroundColor: headerBgColor }}
                        >
                            <h5 className="modal-title fw-bold font-monospace">
                                <i className="bi bi-folder-fill me-2"></i>
                                DOCUMENT REQUEST
                            </h5>
                            <button
                                type="button"
                                className="btn-close"
                                onClick={handleSafeClose}
                                disabled={loading}
                            ></button>
                        </div>

                        <div className="modal-body bg-light">
                            <form onSubmit={handlePreSubmit}>
                                <div className="card border-2 border-dark mb-4">
                                    <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                        <i className="bi bi-person-lines-fill me-2"></i>{" "}
                                        STUDENT DETAILS
                                    </div>
                                    <div className="card-body p-3">
                                        {[
                                            {
                                                label: "Full Name",
                                                icon: "bi-person-circle",
                                                value: fullName,
                                                color: "text-primary",
                                            },
                                            {
                                                label: "LRN",
                                                icon: "bi-upc-scan",
                                                value: studentData.lrn,
                                            },
                                            {
                                                label: "Student No.",
                                                icon: "bi-person-vcard",
                                                value:
                                                    studentData.student_number ||
                                                    "TBA",
                                            },
                                            {
                                                label: "Strand",
                                                icon: "bi-book-half",
                                                value:
                                                    studentData.strand_code ||
                                                    "N/A",
                                            },
                                        ].map((row, idx, arr) => (
                                            <div
                                                key={row.label}
                                                className={`d-flex justify-content-between align-items-center py-2 ${
                                                    idx !== arr.length - 1
                                                        ? "border-bottom border-dark border-1"
                                                        : ""
                                                }`}
                                                style={
                                                    idx !== arr.length - 1
                                                        ? {
                                                              borderBottomStyle:
                                                                  "dashed",
                                                          }
                                                        : {}
                                                }
                                            >
                                                <span className="fw-bold text-dark small text-uppercase font-monospace">
                                                    <i
                                                        className={`bi ${row.icon} me-2`}
                                                    ></i>
                                                    {row.label}:
                                                </span>
                                                <span
                                                    className={`fw-bolder text-uppercase font-monospace ${
                                                        row.color || "text-dark"
                                                    }`}
                                                >
                                                    {row.value}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="card border-2 border-dark mb-4">
                                    <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                        <i className="bi bi-file-earmark-text-fill me-2"></i>{" "}
                                        REQUEST DETAILS
                                    </div>
                                    <div className="card-body row g-3">
                                        <div className="col-12">
                                            <label className="form-label small fw-bold font-monospace border-bottom border-dark pb-2 w-100">
                                                <i className="bi bi-files me-1"></i>{" "}
                                                SELECT DOCUMENTS{" "}
                                                <span className="text-danger">
                                                    *
                                                </span>
                                            </label>

                                            <div className="row g-2 mt-1">
                                                {documentOptions.map(
                                                    (doc, idx) => (
                                                        <div
                                                            className="col-md-6"
                                                            key={idx}
                                                        >
                                                            <div
                                                                className="form-check p-2 border border-dark bg-white shadow-sm d-flex align-items-center"
                                                                style={{
                                                                    cursor: "pointer",
                                                                }}
                                                            >
                                                                <input
                                                                    className="form-check-input ms-1 me-2 border-dark"
                                                                    type="checkbox"
                                                                    id={`docCheck_${idx}`}
                                                                    checked={selectedDocuments.includes(
                                                                        doc.label,
                                                                    )}
                                                                    onChange={() =>
                                                                        handleCheckboxChange(
                                                                            doc.label,
                                                                        )
                                                                    }
                                                                    style={{
                                                                        transform:
                                                                            "scale(1.2)",
                                                                        cursor: "pointer",
                                                                    }}
                                                                    disabled={
                                                                        loading
                                                                    }
                                                                />
                                                                <label
                                                                    className="form-check-label fw-bold small flex-grow-1"
                                                                    htmlFor={`docCheck_${idx}`}
                                                                    style={{
                                                                        cursor: "pointer",
                                                                        fontSize:
                                                                            "0.85rem",
                                                                    }}
                                                                >
                                                                    {doc.label}
                                                                    {doc.group !==
                                                                        "Custom" && (
                                                                        <span
                                                                            className="d-block text-muted"
                                                                            style={{
                                                                                fontSize:
                                                                                    "0.7rem",
                                                                            }}
                                                                        >
                                                                            (
                                                                            {
                                                                                doc.group
                                                                            }
                                                                            )
                                                                        </span>
                                                                    )}
                                                                </label>
                                                            </div>
                                                        </div>
                                                    ),
                                                )}
                                            </div>
                                        </div>

                                        {selectedDocuments.includes(
                                            "Others",
                                        ) && (
                                            <div className="col-12 mt-3 p-3 bg-white border border-2 border-dark">
                                                <div className="d-flex justify-content-between align-items-center mb-1">
                                                    <label
                                                        htmlFor="request-other-document"
                                                        className="form-label small fw-bold font-monospace mb-0"
                                                    >
                                                        <i className="bi bi-pencil-square me-1"></i>{" "}
                                                        SPECIFY DOCUMENT{" "}
                                                        <span className="text-danger ms-1">
                                                            *
                                                        </span>
                                                    </label>
                                                    <small className="text-muted font-monospace">
                                                        {
                                                            (
                                                                otherDocument ||
                                                                ""
                                                            ).length
                                                        }
                                                        /255
                                                    </small>
                                                </div>
                                                <input
                                                    id="request-other-document"
                                                    type="text"
                                                    className="form-control border-dark font-monospace"
                                                    placeholder="Enter document name"
                                                    value={otherDocument}
                                                    onChange={(e) =>
                                                        setOtherDocument(
                                                            e.target.value,
                                                        )
                                                    }
                                                    required={selectedDocuments.includes(
                                                        "Others",
                                                    )}
                                                    maxLength={255}
                                                    disabled={loading}
                                                />
                                            </div>
                                        )}

                                        <div className="col-12 mt-3">
                                            <div className="d-flex justify-content-between align-items-center mb-1">
                                                <label
                                                    htmlFor="request-purpose"
                                                    className="form-label small fw-bold font-monospace mb-0"
                                                >
                                                    <i className="bi bi-chat-left-text-fill me-1"></i>{" "}
                                                    PURPOSE{" "}
                                                    <span className="text-danger ms-1">
                                                        *
                                                    </span>
                                                </label>
                                                <small className="text-muted font-monospace">
                                                    {(purpose || "").length}
                                                    /1000
                                                </small>
                                            </div>
                                            <textarea
                                                id="request-purpose"
                                                className="form-control border-dark font-monospace"
                                                rows="3"
                                                placeholder="e.g. For college admission, employment, etc."
                                                value={purpose}
                                                onChange={(e) =>
                                                    setPurpose(e.target.value)
                                                }
                                                required
                                                maxLength={1000}
                                                disabled={loading}
                                            ></textarea>
                                        </div>

                                        <div className="col-12 d-flex justify-content-center mt-3">
                                            <ReCAPTCHA
                                                ref={recaptchaRef}
                                                sitekey={
                                                    import.meta.env
                                                        .VITE_RECAPTCHA_SITE_KEY
                                                }
                                                onChange={(val) =>
                                                    setCaptchaVal(val)
                                                }
                                                onExpired={() =>
                                                    setCaptchaVal(null)
                                                }
                                                onErrored={() =>
                                                    setCaptchaVal(null)
                                                }
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top border-dark">
                                    <button
                                        type="button"
                                        className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                        onClick={handleSafeClose}
                                        disabled={loading}
                                    >
                                        CANCEL
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn border-2 border-dark fw-bold px-4 btn-press-retro text-dark font-monospace"
                                        style={{
                                            backgroundColor: headerBgColor,
                                        }}
                                        disabled={loading}
                                    >
                                        SEND REQUEST
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            <ConfirmationModal
                show={confirmConfig.show}
                title={confirmConfig.title}
                message={confirmConfig.message}
                confirmText={confirmConfig.confirmText}
                confirmColor={confirmConfig.confirmColor}
                iconClass={confirmConfig.iconClass}
                onConfirm={handleConfirmAction}
                onCancel={() => setConfirmConfig({ show: false })}
            />

            <Loading show={loading} message="SENDING REQUEST..." />
        </>
    );
}
