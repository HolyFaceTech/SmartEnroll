import React, { useState, useRef, useEffect, useCallback } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import ConfirmationModal from "./ConfirmationModal";
import Loading from "../../utils/Loading";

const CSV_IMPORT_PRESETS = {
    students: {
        title: "IMPORT STUDENTS CSV",
        endpointPath: "/students/import",
        advisories: [
            {
                label: "Transaction Logic:",
                text: "Import will automatically rollback if any row contains an error (e.g., Duplicate LRN/Email, Invalid Status, Unregistered Strand, or Section mismatch).",
            },
        ],
        columns:
            "student_number, lrn, first_name, last_name, middle_name, suffix, email, contact_number, status, date_of_birth, gender, place_of_birth, citizenship, civil_status, religion, home_address, provincial_address, current_school_attended, strand_code, section_name, grade_level, term, school_year, learning_modality, general_average, employer_name, employer_contact, father_name, father_occupation, father_contact, mother_name, mother_occupation, mother_contact, guardian_name, guardian_occupation, guardian_contact",
    },
    subjects: {
        title: "IMPORT SUBJECTS CSV",
        endpointPath: "/subjects/import",
        advisories: [
            {
                label: "Transaction Logic:",
                text: "If any row contains a duplicate code or unregistered strand, the entire file will be rejected to prevent partial uploads.",
            },
        ],
        columns: "code, description, grade_level, term, strand_code",
    },
    users: {
        title: "IMPORT USERS CSV",
        endpointPath: "/users/import",
        advisories: [
            {
                label: "Max Rows:",
                text: "Up to 100 user records per CSV file.",
            },
            {
                label: "Validation Note:",
                text: "Import will automatically rollback if a row contains an error (e.g., Duplicate email).",
            },
        ],
        columns:
            "first_name, last_name, middle_name, suffix, email, role, status, contact_number, birthday, gender",
    },
};

export default function CsvImportModal({
    show,
    onClose,
    onSuccess,
    preset,
    apiPrefix = "/api",
    title,
    endpoint,
    advisories,
    columns,
    maxSizeMB = 2,
}) {
    const config = preset ? CSV_IMPORT_PRESETS[preset] : null;
    const modalTitle = title || config?.title || "IMPORT CSV";
    const importEndpoint =
        endpoint || (config ? `${apiPrefix}${config.endpointPath}` : "");
    const extraAdvisories = advisories || config?.advisories || [];
    const requiredColumns = columns || config?.columns || "";

    const [file, setFile] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [confirmConfig, setConfirmConfig] = useState({ show: false });

    const fileInputRef = useRef(null);
    const fileRef = useRef(null);
    const isLoadingRef = useRef(false);

    useEffect(() => {
        fileRef.current = file;
    }, [file]);

    useEffect(() => {
        isLoadingRef.current = isLoading;
    }, [isLoading]);

    const handleClearFile = useCallback(() => {
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = null;
    }, []);

    const handleSafeClose = useCallback(() => {
        if (isLoadingRef.current) return;

        if (fileRef.current) {
            setConfirmConfig({
                show: true,
                title: "CANCEL IMPORT?",
                message:
                    "Are you sure you want to close? Your uploaded file will be removed.",
                confirmText: "YES, CLOSE IT",
                confirmColor: "#F4D03F",
                iconClass: "bi-question-circle-fill",
                isSubmitType: false,
            });
        } else {
            onClose();
        }
    }, [onClose]);

    useEffect(() => {
        if (!show) return;
        window.history.pushState(null, document.title, window.location.href);
        const handlePopState = () => {
            window.history.pushState(
                null,
                document.title,
                window.location.href,
            );
            handleSafeClose();
        };
        window.addEventListener("popstate", handlePopState);
        return () => window.removeEventListener("popstate", handlePopState);
    }, [show, handleSafeClose]);

    if (!show) return null;

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            if (selectedFile.size > maxSizeMB * 1024 * 1024) {
                Toast.fire({
                    icon: "error",
                    title: `File is too large. Maximum size is ${maxSizeMB}MB.`,
                });
                setFile(null);
                e.target.value = null;
                return;
            }
            setFile(selectedFile);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!file) {
            return Toast.fire({
                icon: "warning",
                title: "Please select a CSV file first.",
            });
        }

        setConfirmConfig({
            show: true,
            title: "CONFIRM IMPORT",
            message: (
                <>
                    Are you sure you want to import <br />{" "}
                    <strong>{file.name}</strong>?
                </>
            ),
            confirmText: "YES, IMPORT IT",
            confirmColor: "#55efc4",
            iconClass: "bi-file-earmark-spreadsheet-fill",
            isSubmitType: true,
        });
    };

    const executeImport = async () => {
        setConfirmConfig({ show: false });
        setIsLoading(true);

        const formData = new FormData();
        formData.append("file", file);
        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");

        try {
            const res = await axios.post(importEndpoint, formData, {
                headers: {
                    "Content-Type": "multipart/form-data",
                    Authorization: `Bearer ${token}`,
                },
            });
            Toast.fire({ icon: "success", title: res.data.message });
            handleClearFile();
            onSuccess();
            onClose();
        } catch (error) {
            if (error.response?.status === 401) return;

            Toast.fire({
                icon: "error",
                title:
                    error.response?.data?.message ||
                    "Check your CSV format and try again.",
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleConfirmAction = () => {
        if (confirmConfig.isSubmitType) {
            executeImport();
        } else {
            setConfirmConfig({ show: false });
            handleClearFile();
            onClose();
        }
    };

    return (
        <>
            <div
                className="modal-backdrop fade show"
                style={{ zIndex: 1045 }}
            ></div>
            <div
                className="modal fade show d-block"
                tabIndex="-1"
                style={{ zIndex: 1050 }}
            >
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content card-retro border-2 border-dark shadow">
                        <div
                            className="modal-header border-bottom border-dark text-dark"
                            style={{ backgroundColor: "#55efc4" }}
                        >
                            <h5 className="modal-title fw-bold font-monospace">
                                <i className="bi bi-file-earmark-spreadsheet-fill me-2"></i>
                                {modalTitle}
                            </h5>
                            <button
                                type="button"
                                className="btn-close"
                                onClick={handleSafeClose}
                                disabled={isLoading}
                            ></button>
                        </div>

                        <div className="modal-body bg-light p-4">
                            <div className="alert bg-white border border-dark border-2 text-start p-3 mb-4 rounded-0 shadow-sm">
                                <h6 className="fw-bold font-monospace mb-2 text-danger">
                                    <i className="bi bi-info-circle-fill me-2"></i>
                                    IMPORT ADVISORY & FORMAT
                                </h6>
                                <ul className="small font-monospace mb-2 ps-3 text-muted">
                                    <li className="mb-1">
                                        <strong>Max Size:</strong> {maxSizeMB}MB
                                        per file.
                                    </li>
                                    <li className="mb-1">
                                        <strong>File Type:</strong> Strictly{" "}
                                        <span className="badge bg-dark text-white btn-action-retro">
                                            .csv
                                        </span>{" "}
                                        only.
                                    </li>
                                    {extraAdvisories.map((item, idx) => (
                                        <li key={idx} className="mb-1">
                                            <strong>{item.label}</strong>{" "}
                                            {item.text}
                                        </li>
                                    ))}
                                </ul>

                                <p className="small fw-bold font-monospace mb-1 mt-3">
                                    EXACT CSV HEADER COLUMNS REQUIRED:
                                </p>
                                <div
                                    className="border border-dark p-3 bg-light font-monospace small text-muted"
                                    style={{
                                        fontSize: "0.75rem",
                                        wordWrap: "break-word",
                                        lineHeight: "1.8",
                                    }}
                                >
                                    {requiredColumns}
                                </div>
                            </div>

                            <form
                                onSubmit={handleSubmit}
                                className="mt-2 text-center"
                            >
                                {!file && (
                                    <div
                                        className="p-4 mb-3 position-relative rounded-0"
                                        style={{
                                            border: "2px dashed #000",
                                            backgroundColor: "#fdfbf7",
                                            transition: "all 0.2s ease",
                                        }}
                                    >
                                        <input
                                            type="file"
                                            accept=".csv"
                                            className="position-absolute w-100 h-100 top-0 start-0 opacity-0"
                                            ref={fileInputRef}
                                            onChange={handleFileChange}
                                            required
                                            disabled={isLoading}
                                            style={{ cursor: "pointer" }}
                                            title="Click to upload CSV file"
                                        />
                                        <div className="d-flex flex-column align-items-center pointer-events-none">
                                            <i
                                                className="bi bi-cloud-arrow-up-fill text-dark mb-2"
                                                style={{ fontSize: "2.5rem" }}
                                            ></i>
                                            <span className="fw-bold font-monospace text-dark fs-6">
                                                CLICK OR DRAG CSV FILE HERE
                                            </span>
                                            <span className="small text-muted font-monospace mt-1">
                                                Maximum file size: {maxSizeMB}MB
                                            </span>
                                        </div>
                                    </div>
                                )}

                                {file && (
                                    <div className="d-flex justify-content-between align-items-center bg-white border border-2 border-dark p-3 font-monospace mb-4 shadow-sm text-start">
                                        <div className="d-flex align-items-center overflow-hidden">
                                            <i className="bi bi-filetype-csv text-success fs-2 me-3"></i>
                                            <div>
                                                <div
                                                    className="text-truncate fw-bold text-dark"
                                                    style={{
                                                        maxWidth: "250px",
                                                    }}
                                                >
                                                    {file.name}
                                                </div>
                                                <div className="text-muted small">
                                                    {(
                                                        file.size /
                                                        1024 /
                                                        1024
                                                    ).toFixed(2)}{" "}
                                                    MB
                                                </div>
                                            </div>
                                        </div>
                                        {!isLoading && (
                                            <button
                                                type="button"
                                                className="btn btn-sm border border-dark border-2 fw-bold btn-press-retro px-3 ms-2"
                                                style={{
                                                    backgroundColor: "#F96E5B",
                                                }}
                                                onClick={handleClearFile}
                                                title="Remove File"
                                            >
                                                <i className="bi bi-trash-fill text-white"></i>
                                            </button>
                                        )}
                                    </div>
                                )}

                                <div className="d-flex justify-content-end gap-2 pt-3 border-top border-dark">
                                    <button
                                        type="button"
                                        className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                        onClick={handleSafeClose}
                                        disabled={isLoading}
                                    >
                                        CANCEL
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn border-dark border-2 fw-bold px-4 btn-press-retro text-dark d-flex align-items-center font-monospace"
                                        style={{ backgroundColor: "#55efc4" }}
                                        disabled={isLoading || !file}
                                    >
                                        UPLOAD & IMPORT
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            <ConfirmationModal
                {...confirmConfig}
                disabled={isLoading}
                onCancel={() => setConfirmConfig({ show: false })}
                onConfirm={handleConfirmAction}
            />

            <Loading show={isLoading} message="IMPORTING CSV DATA..." />
        </>
    );
}
