import React from "react";
import Toast from "../../utils/toast";

const formatBytes = (bytes) => {
    const num = Number(bytes || 0);
    if (num <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const power = Math.min(
        Math.floor(Math.log(num) / Math.log(1024)),
        units.length - 1,
    );
    return `${(num / 1024 ** power).toFixed(power === 0 ? 0 : 2)} ${units[power]}`;
};

const getTypeBadge = (type) => {
    switch (type?.toLowerCase()) {
        case "full":
            return { label: "FULL BACKUP", className: "bg-primary text-white" };
        case "database":
            return { label: "DATABASE ONLY", className: "bg-info text-dark" };
        case "files":
            return { label: "FILES ONLY", className: "bg-warning text-dark" };
        default:
            return {
                label: (type || "N/A").toUpperCase(),
                className: "bg-secondary text-white",
            };
    }
};

export default function BackupViewModal({ show, selectedBackup, onClose }) {
    if (!show || !selectedBackup) return null;

    const typeBadge = getTypeBadge(selectedBackup.type);
    const manifest = selectedBackup.manifest || {};
    const dbMeta = manifest.database || null;
    const filesMeta = manifest.files || null;

    const creatorName = (() => {
        const user = selectedBackup.user;
        if (!user) return "Deleted User";

        const first = user.first_name ? String(user.first_name).trim() : "";
        const middleRaw = user.middle_name
            ? String(user.middle_name).trim()
            : "";
        const middleInitial = middleRaw ? `${middleRaw[0].toUpperCase()}.` : "";
        const last = user.last_name ? String(user.last_name).trim() : "";
        const suffix = user.suffix ? String(user.suffix).trim() : "";

        return (
            [first, middleInitial, last, suffix].filter(Boolean).join(" ") ||
            "Deleted User"
        );
    })();

    const handleCopyChecksum = async () => {
        if (!selectedBackup.checksum_sha256) return;
        try {
            await navigator.clipboard.writeText(selectedBackup.checksum_sha256);
            Toast.fire({
                icon: "success",
                title: "SHA-256 checksum copied to clipboard.",
            });
        } catch {
            Toast.fire({
                icon: "error",
                title: "Unable to copy checksum.",
            });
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
                style={{ zIndex: 1050, overflowY: "auto" }}
            >
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content card-retro border-2 border-dark shadow">
                        <div
                            className="modal-header border-bottom border-dark text-white"
                            style={{
                                backgroundColor: "var(--color-primary)",
                            }}
                        >
                            <h5 className="modal-title fw-bold font-monospace">
                                <i className="bi bi-archive-fill me-2"></i>
                                BACKUP DETAILS
                            </h5>
                            <button
                                type="button"
                                className="btn-close btn-close-white"
                                onClick={onClose}
                                aria-label="Close"
                            ></button>
                        </div>

                        <div className="modal-body bg-light">
                            <div className="text-center mb-4 mt-1">
                                <h5
                                    className="fw-bold text-dark mb-2 font-monospace text-break"
                                    style={{ letterSpacing: "0.5px" }}
                                >
                                    {selectedBackup.filename}
                                </h5>
                                <div className="d-flex justify-content-center align-items-center gap-2 flex-wrap">
                                    <span
                                        className={`d-inline-block px-3 py-1 border border-2 border-dark font-monospace fw-bold ${typeBadge.className}`}
                                        style={{
                                            boxShadow:
                                                "3px 3px 0 rgba(0,0,0,0.2)",
                                            letterSpacing: "1px",
                                        }}
                                    >
                                        {typeBadge.label}
                                    </span>
                                    <span
                                        className={`d-inline-block px-3 py-1 border border-2 border-dark font-monospace fw-bold ${
                                            selectedBackup.file_exists
                                                ? "bg-success text-white"
                                                : "bg-danger text-white"
                                        }`}
                                        style={{
                                            boxShadow:
                                                "3px 3px 0 rgba(0,0,0,0.2)",
                                            letterSpacing: "1px",
                                        }}
                                    >
                                        {selectedBackup.file_exists
                                            ? "ARCHIVE INTACT"
                                            : "FILE MISSING"}
                                    </span>
                                </div>
                            </div>

                            <div className="card border-2 border-dark mb-3 rounded-0">
                                <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                    <i className="bi bi-card-list me-2"></i>
                                    ARCHIVE INFORMATION
                                </div>
                                <div className="card-body p-3 bg-white font-monospace small">
                                    <div
                                        className="d-flex justify-content-between align-items-center py-2 border-bottom border-dark border-1 gap-3"
                                        style={{ borderBottomStyle: "dashed" }}
                                    >
                                        <span className="fw-bold text-muted text-uppercase">
                                            <i className="bi bi-hdd-fill me-2"></i>
                                            Archive Size:
                                        </span>
                                        <span className="fw-bold text-primary text-end">
                                            {selectedBackup.formatted_size ||
                                                formatBytes(
                                                    selectedBackup.size_bytes,
                                                )}
                                        </span>
                                    </div>

                                    <div
                                        className="d-flex justify-content-between align-items-center py-2 border-bottom border-dark border-1 gap-3"
                                        style={{ borderBottomStyle: "dashed" }}
                                    >
                                        <span className="fw-bold text-muted text-uppercase">
                                            <i className="bi bi-person-fill me-2"></i>
                                            Created By:
                                        </span>
                                        <span className="fw-bold text-dark text-end">
                                            {creatorName || "Deleted User"}
                                        </span>
                                    </div>

                                    <div
                                        className="d-flex justify-content-between align-items-center py-2 border-bottom border-dark border-1 gap-3"
                                        style={{ borderBottomStyle: "dashed" }}
                                    >
                                        <span className="fw-bold text-muted text-uppercase">
                                            <i className="bi bi-calendar-plus-fill me-2"></i>
                                            Created At:
                                        </span>
                                        <span className="fw-bold text-success text-end">
                                            {selectedBackup.created_at
                                                ? new Date(
                                                      selectedBackup.created_at,
                                                  ).toLocaleString("en-US", {
                                                      month: "short",
                                                      day: "numeric",
                                                      year: "numeric",
                                                      hour: "numeric",
                                                      minute: "2-digit",
                                                  })
                                                : "N/A"}
                                        </span>
                                    </div>

                                    <div
                                        className="py-2 border-bottom border-dark border-1"
                                        style={{ borderBottomStyle: "dashed" }}
                                    >
                                        <span className="fw-bold text-muted text-uppercase d-block mb-1">
                                            <i className="bi bi-tag-fill me-2"></i>
                                            Label / Notes:
                                        </span>
                                        <span className="fw-bold text-dark">
                                            {selectedBackup.notes || (
                                                <span className="text-muted fst-italic">
                                                    No label provided
                                                </span>
                                            )}
                                        </span>
                                    </div>

                                    <div className="pt-2">
                                        <div className="d-flex justify-content-between align-items-center mb-2">
                                            <span className="fw-bold text-muted text-uppercase">
                                                <i className="bi bi-shield-check me-2"></i>
                                                SHA-256 Checksum:
                                            </span>
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-dark fw-bold font-monospace btn-press-retro border-2 border-dark rounded-0"
                                                onClick={handleCopyChecksum}
                                                disabled={
                                                    !selectedBackup.checksum_sha256
                                                }
                                            >
                                                <i className="bi bi-clipboard me-1"></i>{" "}
                                                COPY
                                            </button>
                                        </div>
                                        <code className="d-block p-2 bg-light border border-dark text-dark text-break">
                                            {selectedBackup.checksum_sha256 ||
                                                "N/A"}
                                        </code>
                                    </div>
                                </div>
                            </div>

                            {(dbMeta || filesMeta) && (
                                <div className="row g-3 mb-3">
                                    {dbMeta && (
                                        <div
                                            className={
                                                filesMeta
                                                    ? "col-md-6"
                                                    : "col-12"
                                            }
                                        >
                                            <div className="card border-2 border-dark h-100 rounded-0">
                                                <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace small">
                                                    <i className="bi bi-database-fill me-2"></i>
                                                    DATABASE CONTENTS
                                                </div>
                                                <div className="card-body p-3 bg-white font-monospace small">
                                                    <div className="d-flex justify-content-between py-1">
                                                        <span className="text-muted">
                                                            <i className="bi bi-server me-2"></i>
                                                            Database:
                                                        </span>
                                                        <strong className="text-dark">
                                                            {dbMeta.database_name ||
                                                                "N/A"}
                                                        </strong>
                                                    </div>
                                                    <div className="d-flex justify-content-between py-1">
                                                        <span className="text-muted">
                                                            <i className="bi bi-table me-2"></i>
                                                            Tables:
                                                        </span>
                                                        <strong className="text-dark">
                                                            {dbMeta.table_count ??
                                                                0}
                                                        </strong>
                                                    </div>
                                                    <div className="d-flex justify-content-between py-1">
                                                        <span className="text-muted">
                                                            <i className="bi bi-list-ol me-2"></i>
                                                            Exported Rows:
                                                        </span>
                                                        <strong className="text-dark">
                                                            {(
                                                                dbMeta.total_rows ??
                                                                0
                                                            ).toLocaleString()}
                                                        </strong>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {filesMeta && (
                                        <div
                                            className={
                                                dbMeta ? "col-md-6" : "col-12"
                                            }
                                        >
                                            <div className="card border-2 border-dark h-100 rounded-0">
                                                <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace small">
                                                    <i className="bi bi-folder-fill me-2"></i>
                                                    STORED FILES CONTENTS
                                                </div>
                                                <div className="card-body p-3 bg-white font-monospace small">
                                                    <div className="d-flex justify-content-between py-1">
                                                        <span className="text-muted">
                                                            <i className="bi bi-file-earmark-fill me-2"></i>
                                                            Archived Files:
                                                        </span>
                                                        <strong className="text-dark">
                                                            {(
                                                                filesMeta.file_count ??
                                                                0
                                                            ).toLocaleString()}
                                                        </strong>
                                                    </div>
                                                    <div className="d-flex justify-content-between py-1">
                                                        <span className="text-muted">
                                                            <i className="bi bi-hdd-stack-fill me-2"></i>
                                                            Source Size:
                                                        </span>
                                                        <strong className="text-dark">
                                                            {formatBytes(
                                                                filesMeta.source_bytes,
                                                            )}
                                                        </strong>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="d-flex justify-content-end gap-2 pt-3 border-top border-dark">
                                <button
                                    type="button"
                                    className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                    onClick={onClose}
                                >
                                    CLOSE
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
