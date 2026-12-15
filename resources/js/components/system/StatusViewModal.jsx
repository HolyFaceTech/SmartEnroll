import React from "react";

export default function StatusViewModal({ show, selectedStatus, onClose }) {
    if (!show || !selectedStatus) return null;

    const getBadgeColor = (status) => {
        return status?.toLowerCase() === "done"
            ? "bg-success text-white"
            : "bg-warning text-dark";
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
                                <i className="bi bi-info-square-fill me-2"></i>{" "}
                                STATUS DETAILS
                            </h5>
                            <button
                                type="button"
                                className="btn-close btn-close-white"
                                onClick={onClose}
                            ></button>
                        </div>
                        <div className="modal-body bg-light">
                            <div className="text-center mb-4 mt-2">
                                <h4
                                    className="fw-black text-dark mb-1 font-monospace text-uppercase"
                                    style={{ letterSpacing: "1px" }}
                                >
                                    {selectedStatus.name}
                                </h4>
                                <div
                                    className={`d-inline-block px-4 py-2 mt-2 border border-2 border-dark font-monospace ${getBadgeColor(selectedStatus.status)}`}
                                    style={{
                                        boxShadow: "4px 4px 0 rgba(0,0,0,0.2)",
                                        fontWeight: "bold",
                                        letterSpacing: "2px",
                                    }}
                                >
                                    {selectedStatus.status
                                        ? selectedStatus.status.toUpperCase()
                                        : "N/A"}
                                </div>
                            </div>
                            <div className="card border-2 border-dark mb-4">
                                <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                    <i className="bi bi-card-list me-2"></i>{" "}
                                    INFORMATION DETAILS
                                </div>
                                <div className="card-body p-3 bg-white">
                                    <div
                                        className="mb-3 border-bottom border-dark border-1"
                                        style={{
                                            borderBottomStyle: "dashed",
                                        }}
                                    >
                                        <span className="fw-bold text-dark small text-uppercase font-monospace d-block mb-1">
                                            <i className="bi bi-card-text me-2"></i>{" "}
                                            Description:
                                        </span>
                                        <p className="font-monospace fw-bold text-dark mb-3">
                                            {selectedStatus.description}
                                        </p>
                                    </div>
                                    <div
                                        className="d-flex justify-content-between align-items-center py-2 border-bottom border-dark border-1"
                                        style={{
                                            borderBottomStyle: "dashed",
                                        }}
                                    >
                                        <span className="fw-bold text-dark small text-uppercase font-monospace">
                                            <i className="bi bi-calendar-plus me-2"></i>{" "}
                                            Created At:
                                        </span>
                                        <span className="fw-bolder font-monospace text-dark text-end">
                                            {selectedStatus.created_at
                                                ? new Date(
                                                      selectedStatus.created_at,
                                                  ).toLocaleDateString()
                                                : ""}
                                        </span>
                                    </div>
                                    <div className="d-flex justify-content-between align-items-center py-2">
                                        <span className="fw-bold text-dark small text-uppercase font-monospace">
                                            <i className="bi bi-calendar-check me-2"></i>{" "}
                                            Done At:
                                        </span>
                                        <span
                                            className={`fw-bolder font-monospace text-end ${selectedStatus.done_at ? "text-success" : "text-muted"}`}
                                        >
                                            {selectedStatus.done_at
                                                ? new Date(
                                                      selectedStatus.done_at,
                                                  ).toLocaleDateString()
                                                : "-/-/-"}
                                        </span>
                                    </div>
                                </div>
                            </div>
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
