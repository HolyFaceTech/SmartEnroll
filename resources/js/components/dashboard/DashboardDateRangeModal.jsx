import React, { useEffect, useState } from "react";
import Toast from "../../utils/toast";
import ConfirmationModal from "../shared/ConfirmationModal";

export default function DashboardDateRangeModal({
    show,
    initialStart = "",
    initialEnd = "",
    onClose,
    onApply,
}) {
    const [formData, setFormData] = useState({
        start_date: initialStart,
        end_date: initialEnd,
    });
    const [confirmConfig, setConfirmConfig] = useState({ show: false });

    useEffect(() => {
        if (show) {
            setFormData({
                start_date: initialStart || "",
                end_date: initialEnd || "",
            });
            setConfirmConfig({ show: false });
        }
    }, [show, initialStart, initialEnd]);

    const handleSafeClose = () => {
        setConfirmConfig({
            show: true,
            title: "CANCEL DATE RANGE?",
            message:
                "Are you sure you want to close? Any selected date range will be discarded.",
            confirmText: "YES, CLOSE IT",
            confirmColor: "#F4D03F",
            iconClass: "bi-question-circle-fill",
            isSubmitType: false,
        });
    };

    const handleConfirmAction = () => {
        if (confirmConfig.isSubmitType) {
            setConfirmConfig({ show: false });
            onApply?.({
                start_date: formData.start_date,
                end_date: formData.end_date,
            });
        } else {
            setConfirmConfig({ show: false });
            onClose?.();
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => {
            const next = { ...prev, [name]: value };

            if (
                name === "start_date" &&
                value &&
                next.end_date &&
                next.end_date < value
            ) {
                next.end_date = value;
            }

            return next;
        });
    };

    const isEndBeforeStart = Boolean(
        formData.start_date &&
        formData.end_date &&
        formData.end_date < formData.start_date,
    );

    const spanDays =
        formData.start_date && formData.end_date && !isEndBeforeStart
            ? Math.round(
                  (new Date(formData.end_date) -
                      new Date(formData.start_date)) /
                      (1000 * 60 * 60 * 24),
              )
            : 0;

    const isSpanTooLong = spanDays > 366;
    const isInvalid =
        !formData.start_date ||
        !formData.end_date ||
        isEndBeforeStart ||
        isSpanTooLong;

    const handleFormSubmit = (e) => {
        e.preventDefault();

        if (!formData.start_date || !formData.end_date) {
            Toast.fire({
                icon: "warning",
                title: "Please select both start date and end date.",
            });
            return;
        }

        if (isEndBeforeStart) {
            Toast.fire({
                icon: "warning",
                title: "End date cannot be earlier than the start date.",
            });
            return;
        }

        if (isSpanTooLong) {
            Toast.fire({
                icon: "warning",
                title: "Date range cannot exceed 366 days.",
            });
            return;
        }

        setConfirmConfig({
            show: true,
            title: "APPLY CUSTOM DATE RANGE?",
            message: (
                <>
                    Are you sure you want to apply the date range from <br />
                    <strong>{formData.start_date}</strong> to{" "}
                    <strong>{formData.end_date}</strong>?
                </>
            ),
            confirmText: "YES, APPLY RANGE",
            confirmColor: "#3F9AAE",
            iconClass: "bi-calendar-range-fill",
            isSubmitType: true,
        });
    };

    if (!show) return null;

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
                                <i className="bi bi-calendar-range-fill me-2"></i>
                                CUSTOM DATE RANGE
                            </h5>
                            <button
                                type="button"
                                className="btn-close btn-close-white"
                                onClick={handleSafeClose}
                                aria-label="Close"
                            ></button>
                        </div>

                        <div className="modal-body bg-light">
                            <form onSubmit={handleFormSubmit} noValidate>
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
                                                    className="form-control border-dark font-monospace fw-bold text-center"
                                                    value={formData.start_date}
                                                    onChange={handleChange}
                                                    required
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
                                                    className={`form-control font-monospace fw-bold text-center ${
                                                        isEndBeforeStart ||
                                                        isSpanTooLong
                                                            ? "border-danger is-invalid"
                                                            : "border-dark"
                                                    }`}
                                                    value={formData.end_date}
                                                    onChange={handleChange}
                                                    min={
                                                        formData.start_date ||
                                                        undefined
                                                    }
                                                    disabled={
                                                        !formData.start_date
                                                    }
                                                    required
                                                />
                                            </div>
                                        </div>

                                        {isEndBeforeStart ? (
                                            <small className="font-monospace d-block mt-3 text-danger fw-bold">
                                                <i className="bi bi-exclamation-triangle-fill me-1"></i>
                                                End date cannot be earlier than
                                                the start date (
                                                {formData.start_date}).
                                            </small>
                                        ) : isSpanTooLong ? (
                                            <small className="font-monospace d-block mt-3 text-danger fw-bold">
                                                <i className="bi bi-exclamation-triangle-fill me-1"></i>
                                                Date range cannot exceed 366
                                                days ({spanDays} days selected).
                                            </small>
                                        ) : (
                                            <small className="font-monospace d-block mt-3 text-muted">
                                                <i className="bi bi-info-circle-fill me-1"></i>
                                                Applies to document requests,
                                                intake trends, and staff
                                                activity (max 366 days, 12:00 AM
                                                to 11:59 PM).
                                            </small>
                                        )}
                                    </div>
                                </div>

                                <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top border-dark">
                                    <button
                                        type="button"
                                        className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                        onClick={handleSafeClose}
                                    >
                                        CANCEL
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isInvalid}
                                        className="btn border-2 border-dark fw-bold px-4 btn-press-retro text-dark font-monospace d-flex align-items-center gap-2"
                                        style={{
                                            backgroundColor:
                                                "var(--color-primary)",
                                            opacity: isInvalid ? 0.6 : 1,
                                        }}
                                    >
                                        APPLY RANGE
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
        </>
    );
}
