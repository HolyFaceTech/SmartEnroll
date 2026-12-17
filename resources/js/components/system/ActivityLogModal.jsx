import React, { useEffect, useState } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import ConfirmationModal from "../shared/ConfirmationModal";
import Loading from "../../utils/Loading";

export default function ActivityLogModal({
    show,
    type = "export",
    onClose,
    onSuccess,
    apiPrefix = "/api",
}) {
    const initialForm = {
        start_date: "",
        end_date: "",
    };

    const [formData, setFormData] = useState(initialForm);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState("");
    const [confirmConfig, setConfirmConfig] = useState({ show: false });

    const isDelete = type === "delete";

    useEffect(() => {
        if (show) {
            setFormData(initialForm);
            setConfirmConfig({ show: false });
        }
    }, [show, type]);

    const handleChange = (e) =>
        setFormData({ ...formData, [e.target.name]: e.target.value });

    const handleSafeClose = () => {
        setConfirmConfig({
            show: true,
            title: isDelete ? "CANCEL DELETION?" : "CANCEL EXPORT?",
            message:
                "Are you sure you want to close? Any selected date range will be cleared.",
            confirmText: "YES, CLOSE IT",
            confirmColor: "#F4D03F",
            iconClass: "bi-question-circle-fill",
            isSubmitType: false,
        });
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();

        if (!formData.start_date || !formData.end_date) {
            Toast.fire({
                icon: "warning",
                title: "Please select both start date and end date.",
            });
            return;
        }

        if (formData.end_date < formData.start_date) {
            Toast.fire({
                icon: "warning",
                title: "End date must be the same as or later than the start date.",
            });
            return;
        }

        if (isDelete) {
            setLoadingMessage("CHECKING ACTIVITY LOGS...");
            setIsLoading(true);

            const token =
                localStorage.getItem("token") ||
                sessionStorage.getItem("token");

            try {
                const res = await axios.get(
                    `${apiPrefix}/activity-logs/count`,
                    {
                        params: formData,
                        headers: { Authorization: `Bearer ${token}` },
                    },
                );

                const count = Number(res.data?.count || 0);

                if (count === 0) {
                    Toast.fire({
                        icon: "info",
                        title: "No activity logs found within the selected date range.",
                    });
                    return;
                }

                const isBulk = count > 1;
                const logText = isBulk ? "LOGS" : "LOG";

                setConfirmConfig({
                    show: true,
                    title: `DELETE ${count.toLocaleString()} ACTIVITY ${logText}?`,
                    message: (
                        <>
                            Deleted logs will be moved to the Recycle Bin. Are
                            you sure you want to delete{" "}
                            <strong>{count.toLocaleString()}</strong> activity{" "}
                            {isBulk ? "logs" : "log"} from{" "}
                            <strong>{formData.start_date}</strong> to{" "}
                            <strong>{formData.end_date}</strong>?
                        </>
                    ),
                    confirmText: isBulk ? "YES, DELETE THEM" : "YES, DELETE IT",
                    confirmColor: "#F96E5B",
                    iconClass: "bi-trash-fill",
                    isSubmitType: true,
                });
            } catch (error) {
                const msg = await parseErrorMessage(
                    error,
                    "Failed to count matching activity logs.",
                );
                Toast.fire({ icon: "error", title: msg });
            } finally {
                setIsLoading(false);
            }
        } else {
            setConfirmConfig({
                show: true,
                title: "CONFIRM EXPORT?",
                message: (
                    <>
                        Are you sure you want to export activity logs from{" "}
                        <strong>{formData.start_date}</strong> to{" "}
                        <strong>{formData.end_date}</strong> as CSV?
                    </>
                ),
                confirmText: "YES, EXPORT IT",
                confirmColor: "#55efc4",
                iconClass: "bi-filetype-csv",
                isSubmitType: true,
            });
        }
    };

    const handleConfirmAction = () => {
        if (confirmConfig.isSubmitType) {
            if (isDelete) {
                executeDelete();
            } else {
                executeExport();
            }
        } else {
            setConfirmConfig({ show: false });
            onClose();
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
                "Too many requests. Please wait a moment and try again."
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

    const executeExport = async () => {
        setConfirmConfig({ show: false });
        setLoadingMessage("EXPORTING ACTIVITY LOGS...");
        setIsLoading(true);

        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");

        try {
            const res = await axios.post(
                `${apiPrefix}/activity-logs/export-csv`,
                formData,
                {
                    headers: { Authorization: `Bearer ${token}` },
                    responseType: "blob",
                },
            );

            const disposition = res.headers["content-disposition"];
            let fileName = `activity_logs_${formData.start_date}_to_${formData.end_date}.csv`;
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
                title: "Activity logs exported successfully!",
            });

            if (onSuccess) onSuccess();
            onClose();
        } catch (error) {
            const msg = await parseErrorMessage(
                error,
                "Failed to export activity logs.",
            );
            Toast.fire({ icon: "error", title: msg });
        } finally {
            setIsLoading(false);
        }
    };

    const executeDelete = async () => {
        setConfirmConfig({ show: false });
        setLoadingMessage("DELETING ACTIVITY LOGS...");
        setIsLoading(true);

        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");

        try {
            const res = await axios.post(
                `${apiPrefix}/activity-logs/bulk-delete`,
                formData,
                {
                    headers: { Authorization: `Bearer ${token}` },
                },
            );

            Toast.fire({
                icon: "success",
                title:
                    res.data?.message || "Activity logs deleted successfully!",
            });

            if (onSuccess) onSuccess();
            onClose();
        } catch (error) {
            const msg = await parseErrorMessage(
                error,
                "Failed to delete activity logs.",
            );
            Toast.fire({ icon: "error", title: msg });
        } finally {
            setIsLoading(false);
        }
    };

    if (!show) return null;

    const headerBgColor = isDelete ? "#F96E5B" : "#55efc4";
    const headerTextColor = isDelete ? "text-white" : "text-dark";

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
                            className={`modal-header border-bottom border-dark ${headerTextColor}`}
                            style={{ backgroundColor: headerBgColor }}
                        >
                            <h5 className="modal-title fw-bold font-monospace">
                                {isDelete ? (
                                    <>
                                        <i className="bi bi-trash-fill me-2"></i>
                                        DELETE ACTIVITY LOGS
                                    </>
                                ) : (
                                    <>
                                        <i className="bi bi-file-earmark-spreadsheet-fill me-2"></i>
                                        EXPORT ACTIVITY LOGS
                                    </>
                                )}
                            </h5>
                            <button
                                type="button"
                                className={`btn-close ${!isDelete ? "btn-close-dark" : "btn-close-white"}`}
                                onClick={handleSafeClose}
                                disabled={isLoading}
                            ></button>
                        </div>

                        <div className="modal-body bg-light">
                            <form onSubmit={handleFormSubmit}>
                                <div className="card border-2 border-dark mb-4">
                                    <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                        <i className="bi bi-calendar-range-fill me-2"></i>{" "}
                                        SELECT DATE RANGE
                                    </div>
                                    <div className="card-body">
                                        <div className="row g-3">
                                            <div className="col-md-6">
                                                <label className="form-label small fw-bold font-monospace">
                                                    <i className="bi bi-calendar-check-fill me-1"></i>{" "}
                                                    START DATE{" "}
                                                    <span className="text-danger ms-1">
                                                        *
                                                    </span>
                                                </label>
                                                <input
                                                    type="date"
                                                    name="start_date"
                                                    className="form-control border-dark font-monospace text-center fw-bold"
                                                    value={formData.start_date}
                                                    onChange={handleChange}
                                                    max={
                                                        formData.end_date ||
                                                        undefined
                                                    }
                                                    required
                                                    disabled={isLoading}
                                                />
                                            </div>

                                            <div className="col-md-6">
                                                <label className="form-label small fw-bold font-monospace">
                                                    <i className="bi bi-calendar-x-fill me-1"></i>{" "}
                                                    END DATE{" "}
                                                    <span className="text-danger ms-1">
                                                        *
                                                    </span>
                                                </label>
                                                <input
                                                    type="date"
                                                    name="end_date"
                                                    className="form-control border-dark font-monospace text-center fw-bold"
                                                    value={formData.end_date}
                                                    onChange={handleChange}
                                                    min={
                                                        formData.start_date ||
                                                        undefined
                                                    }
                                                    required
                                                    disabled={isLoading}
                                                />
                                            </div>
                                        </div>

                                        <small
                                            className={`font-monospace d-block mt-3 ${isDelete ? "text-danger fw-bold" : "text-muted"}`}
                                        >
                                            <i
                                                className={`bi ${isDelete ? "bi-exclamation-triangle-fill" : "bi-info-circle-fill"} me-1`}
                                            ></i>
                                            {isDelete
                                                ? "Deletes all logs from 12:00 AM of the start date to 11:59 PM of the end date. Consider exporting a CSV backup first."
                                                : "Includes all logs from 12:00 AM of the start date to 11:59 PM of the end date."}
                                        </small>
                                    </div>
                                </div>

                                <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top border-dark">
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
                                        className="btn border-2 border-dark fw-bold px-4 btn-press-retro d-flex align-items-center gap-2 font-monospace text-dark"
                                        style={{
                                            backgroundColor: headerBgColor,
                                        }}
                                        disabled={isLoading}
                                    >
                                        {isDelete ? (
                                            <>DELETE</>
                                        ) : (
                                            <>EXPORT CSV</>
                                        )}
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
                onConfirm={handleConfirmAction}
            />

            <Loading
                show={isLoading}
                message={
                    loadingMessage ||
                    (isDelete
                        ? "DELETING ACTIVITY LOGS..."
                        : "EXPORTING ACTIVITY LOGS...")
                }
            />
        </>
    );
}
