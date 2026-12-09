import React, { useEffect, useState } from "react";
import ConfirmationModal from "../shared/ConfirmationModal";

const BACKUP_TYPES = [
    {
        value: "full",
        label: "FULL BACKUP",
        subtitle: "MySQL database dump + all uploaded student files",
        icon: "bi-layers-fill",
    },
    {
        value: "database",
        label: "DATABASE ONLY",
        subtitle: "Fast MySQL schema & records snapshot (.sql)",
        icon: "bi-database-fill",
    },
    {
        value: "files",
        label: "STORED FILES ONLY",
        subtitle: "Uploaded student requirements & photos (storage/app/public)",
        icon: "bi-folder-fill",
    },
];

export default function BackupModal({
    show,
    onClose,
    onSubmit,
    submitting = false,
}) {
    const [type, setType] = useState("full");
    const [notes, setNotes] = useState("");
    const [notesError, setNotesError] = useState("");
    const [confirmConfig, setConfirmConfig] = useState({ show: false });

    useEffect(() => {
        if (show) {
            setType("full");
            setNotes("");
            setNotesError("");
            setConfirmConfig({ show: false });
        }
    }, [show]);

    if (!show) return null;

    const handleSafeClose = () => {
        if (submitting) return;
        setConfirmConfig({
            show: true,
            title: "CANCEL CREATION?",
            message:
                "Are you sure you want to close? Any unsaved data will be lost.",
            confirmText: "YES, CLOSE IT",
            confirmColor: "#F4D03F",
            iconClass: "bi-question-circle-fill",
        });
    };

    const handleConfirmClose = () => {
        setConfirmConfig({ show: false });
        onClose?.();
    };

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (submitting) return;

        const trimmedNotes = notes.trim();
        if (!trimmedNotes) {
            setNotesError("Label / Notes is required.");
            return;
        }

        setNotesError("");
        onSubmit?.({
            type,
            notes: trimmedNotes,
        });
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
                style={{ zIndex: 1050, overflowY: "auto" }}
            >
                <div className="modal-dialog modal-dialog-centered">
                    <div className="modal-content card-retro border-2 border-dark shadow">
                        <div
                            className="modal-header border-bottom border-dark text-white"
                            style={{
                                backgroundColor: "var(--color-primary)",
                            }}
                        >
                            <h5 className="modal-title fw-bold font-monospace">
                                <i className="bi bi-cloud-plus-fill me-2"></i>
                                CREATE SYSTEM BACKUP
                            </h5>
                            <button
                                type="button"
                                className="btn-close btn-close-white"
                                onClick={handleSafeClose}
                                disabled={submitting}
                            ></button>
                        </div>

                        <div className="modal-body bg-light">
                            <form onSubmit={handleFormSubmit} noValidate>
                                <div className="card border-2 border-dark mb-4">
                                    <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                        <i className="bi bi-hdd-stack-fill me-2"></i>{" "}
                                        BACKUP CONFIGURATION
                                    </div>
                                    <div className="card-body">
                                        <div className="mb-3">
                                            <label className="form-label small fw-bold font-monospace">
                                                <i className="bi bi-layers-fill me-1"></i>{" "}
                                                BACKUP SCOPE{" "}
                                                <span className="text-danger ms-1">
                                                    *
                                                </span>
                                            </label>
                                            <div className="d-flex flex-column gap-2">
                                                {BACKUP_TYPES.map((option) => {
                                                    const isSelected =
                                                        type === option.value;
                                                    return (
                                                        <label
                                                            key={option.value}
                                                            className="d-flex align-items-start gap-3 p-3 border border-2 border-dark rounded-0 font-monospace"
                                                            style={{
                                                                cursor: submitting
                                                                    ? "not-allowed"
                                                                    : "pointer",
                                                                backgroundColor:
                                                                    isSelected
                                                                        ? "#FFF6E0"
                                                                        : "#FFFFFF",
                                                                boxShadow:
                                                                    isSelected
                                                                        ? "3px 3px 0 #000"
                                                                        : "none",
                                                                transition:
                                                                    "all 0.15s ease",
                                                            }}
                                                        >
                                                            <input
                                                                type="radio"
                                                                name="backup_type"
                                                                value={
                                                                    option.value
                                                                }
                                                                checked={
                                                                    isSelected
                                                                }
                                                                disabled={
                                                                    submitting
                                                                }
                                                                required
                                                                onChange={(e) =>
                                                                    setType(
                                                                        e.target
                                                                            .value,
                                                                    )
                                                                }
                                                                className="form-check-input border-dark border-2 mt-1 flex-shrink-0"
                                                            />
                                                            <div className="flex-grow-1">
                                                                <div className="d-flex align-items-center gap-2 flex-wrap">
                                                                    <i
                                                                        className={`bi ${option.icon} text-dark`}
                                                                    ></i>
                                                                    <span className="fw-bold text-dark">
                                                                        {
                                                                            option.label
                                                                        }
                                                                    </span>
                                                                </div>
                                                                <small className="text-muted d-block mt-1">
                                                                    {
                                                                        option.subtitle
                                                                    }
                                                                </small>
                                                            </div>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="mb-3">
                                            <div className="d-flex justify-content-between align-items-center mb-1">
                                                <label
                                                    htmlFor="backup-notes"
                                                    className="form-label small fw-bold font-monospace mb-0"
                                                >
                                                    <i className="bi bi-tag-fill me-1"></i>{" "}
                                                    LABEL / NOTES{" "}
                                                    <span className="text-danger ms-1">
                                                        *
                                                    </span>
                                                </label>
                                                <small className="text-muted font-monospace">
                                                    {notes.length}/150
                                                </small>
                                            </div>
                                            <input
                                                id="backup-notes"
                                                type="text"
                                                maxLength={150}
                                                required
                                                disabled={submitting}
                                                className={`form-control ${
                                                    notesError
                                                        ? "border-danger is-invalid"
                                                        : "border-dark"
                                                }`}
                                                placeholder="e.g., Before SY 2026-2027 rollover"
                                                value={notes}
                                                onChange={(e) => {
                                                    setNotes(e.target.value);
                                                    if (notesError)
                                                        setNotesError("");
                                                }}
                                            />
                                            {notesError && (
                                                <div className="invalid-feedback d-block font-monospace fw-bold small mt-1">
                                                    <i className="bi bi-exclamation-circle-fill me-1"></i>
                                                    {notesError}
                                                </div>
                                            )}
                                        </div>

                                        <div className="form-text mt-2 small text-muted font-monospace fst-italic">
                                            <i className="bi bi-info-circle-fill me-1"></i>
                                            Archives are saved privately outside
                                            public storage. Download a copy to
                                            an external drive or cloud folder
                                            for off-site safety.
                                        </div>
                                    </div>
                                </div>

                                <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top border-dark">
                                    <button
                                        type="button"
                                        className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                        onClick={handleSafeClose}
                                        disabled={submitting}
                                    >
                                        CANCEL
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn border-2 border-dark fw-bold px-4 btn-press-retro d-flex align-items-center text-white font-monospace"
                                        style={{
                                            backgroundColor:
                                                "var(--color-primary)",
                                        }}
                                        disabled={submitting}
                                    >
                                        SUBMIT
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            <ConfirmationModal
                {...confirmConfig}
                onCancel={() => setConfirmConfig({ show: false })}
                onConfirm={handleConfirmClose}
            />
        </>
    );
}
