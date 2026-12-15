import React, { useEffect, useState } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import ConfirmationModal from "../shared/ConfirmationModal";
import Loading from "../../utils/Loading";

export default function SubjectModal({
    show,
    type,
    selectedSubject,
    strands,
    onClose,
    onSuccess,
    apiPrefix = "/api",
}) {
    const initialForm = {
        code: "",
        description: "",
        strand_id: "",
        grade_level: "",
        term: "",
    };

    const [formData, setFormData] = useState(initialForm);
    const [isLoading, setIsLoading] = useState(false);
    const [confirmConfig, setConfirmConfig] = useState({ show: false });

    useEffect(() => {
        if (type === "edit" && selectedSubject) {
            setFormData({
                code: selectedSubject.code,
                description: selectedSubject.description,
                strand_id: selectedSubject.strand_id || "",
                grade_level: selectedSubject.grade_level,
                term: selectedSubject.term,
            });
        } else {
            setFormData(initialForm);
        }
    }, [type, selectedSubject, show]);

    const handleChange = (e) =>
        setFormData({ ...formData, [e.target.name]: e.target.value });

    const handleFormSubmit = (e) => {
        e.preventDefault();
        const actionName = type === "create" ? "CREATE" : "UPDATE";
        const btnColor = type === "create" ? "#3F9AAE" : "#F4D03F";
        const icon = type === "create" ? "bi-book-half" : "bi-pencil-square";

        const messageContent =
            type === "create" ? (
                "Are you sure you want to create this new subject?"
            ) : (
                <>
                    Are you sure you want to save changes for <br />
                    <strong>{formData.code}</strong>?
                </>
            );

        setConfirmConfig({
            show: true,
            title: `CONFIRM ${actionName}?`,
            message: messageContent,
            confirmText: `YES, ${actionName}`,
            confirmColor: btnColor,
            iconClass: icon,
            isSubmitType: true,
        });
    };

    const handleSafeClose = () => {
        setConfirmConfig({
            show: true,
            title: type === "create" ? "CANCEL CREATION?" : "CANCEL UPDATE?",
            message:
                "Are you sure you want to close? Any unsaved data will be lost.",
            confirmText: "YES, CLOSE IT",
            confirmColor: "#F4D03F",
            iconClass: "bi-question-circle-fill",
            isSubmitType: false,
        });
    };

    const handleConfirmAction = () => {
        if (confirmConfig.isSubmitType) {
            executeSubmit();
        } else {
            setConfirmConfig({ show: false });
            onClose();
        }
    };

    const executeSubmit = async () => {
        setConfirmConfig({ show: false });
        setIsLoading(true);

        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");
        const headers = { Authorization: `Bearer ${token}` };

        try {
            if (type === "create") {
                const res = await axios.post(
                    `${apiPrefix}/subjects`,
                    formData,
                    { headers },
                );
                Toast.fire({
                    icon: "success",
                    title: res.data.message || "Subject Created Successfully!",
                });
            } else {
                const res = await axios.put(
                    `${apiPrefix}/subjects/${selectedSubject.id}`,
                    formData,
                    { headers },
                );
                Toast.fire({
                    icon: "success",
                    title: res.data.message || "Subject Updated Successfully!",
                });
            }
            if (onSuccess) onSuccess();
            onClose();
        } catch (error) {
            let msg = "Action Failed";
            if (error.response?.status === 422) {
                msg = Object.values(error.response.data.errors)
                    .flat()
                    .join("\n");
            } else if (error.response?.data?.message) {
                msg = error.response.data.message;
            }
            Toast.fire({ icon: "error", title: msg });
        } finally {
            setIsLoading(false);
        }
    };

    if (!show) return null;

    const isUpdate = type === "edit";
    const headerBgColor = isUpdate ? "#F4D03F" : "var(--color-primary)";
    const headerTextColor = isUpdate ? "text-dark" : "text-white";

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
                                {type === "create" ? (
                                    <>
                                        <i className="bi bi-book-half me-2"></i>
                                        CREATE SUBJECT
                                    </>
                                ) : (
                                    <>
                                        <i className="bi bi-pencil-square me-2"></i>
                                        UPDATE SUBJECT
                                    </>
                                )}
                            </h5>
                            <button
                                type="button"
                                className={`btn-close ${!isUpdate ? "btn-close-white" : ""}`}
                                onClick={handleSafeClose}
                            ></button>
                        </div>

                        <div className="modal-body bg-light">
                            <form onSubmit={handleFormSubmit}>
                                <div className="card border-2 border-dark mb-4">
                                    <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                        <i className="bi bi-info-square-fill me-2"></i>{" "}
                                        SUBJECT DETAILS
                                    </div>
                                    <div className="card-body row g-3">
                                        <div className="col-12">
                                            <div className="d-flex justify-content-between align-items-center mb-1">
                                                <label
                                                    htmlFor="subject-code"
                                                    className="form-label small fw-bold font-monospace mb-0"
                                                >
                                                    <i className="bi bi-code-square me-1"></i>{" "}
                                                    SUBJECT CODE{" "}
                                                    <span className="text-danger ms-1">
                                                        *
                                                    </span>
                                                </label>
                                                <small className="text-muted font-monospace">
                                                    {
                                                        (formData.code || "")
                                                            .length
                                                    }
                                                    /20
                                                </small>
                                            </div>
                                            <input
                                                id="subject-code"
                                                type="text"
                                                name="code"
                                                className="form-control border-dark fw-bold text-uppercase font-monospace"
                                                placeholder="e.g., MATH01"
                                                value={formData.code}
                                                onChange={handleChange}
                                                required
                                                maxLength={20}
                                                disabled={isLoading}
                                            />
                                        </div>

                                        <div className="col-12">
                                            <label className="form-label small fw-bold font-monospace">
                                                <i className="bi bi-text-paragraph me-1"></i>{" "}
                                                DESCRIPTION{" "}
                                                <span className="text-danger ms-1">
                                                    *
                                                </span>
                                            </label>
                                            <textarea
                                                name="description"
                                                className="form-control border-dark font-monospace"
                                                rows="2"
                                                placeholder="e.g., General Mathematics"
                                                value={formData.description}
                                                onChange={handleChange}
                                                required
                                                disabled={isLoading}
                                            ></textarea>
                                        </div>

                                        <div className="col-12">
                                            <label className="form-label small fw-bold font-monospace">
                                                <i className="bi bi-diagram-3-fill me-1"></i>{" "}
                                                STRAND{" "}
                                                <span className="text-danger ms-1">
                                                    *
                                                </span>
                                            </label>
                                            <select
                                                name="strand_id"
                                                className="form-control fw-bold border-dark font-monospace"
                                                value={formData.strand_id}
                                                onChange={handleChange}
                                                required
                                                disabled={isLoading}
                                            >
                                                <option value="">
                                                    -- Select Strand --
                                                </option>
                                                {strands.map((strand) => (
                                                    <option
                                                        key={strand.id}
                                                        value={strand.id}
                                                    >
                                                        {strand.code} -{" "}
                                                        {strand.description}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="col-12">
                                            <label className="form-label small fw-bold font-monospace">
                                                <i className="bi bi-bar-chart-steps me-1"></i>{" "}
                                                GRADE LEVEL{" "}
                                                <span className="text-danger ms-1">
                                                    *
                                                </span>
                                            </label>
                                            <select
                                                name="grade_level"
                                                className="form-control fw-bold border-dark font-monospace text-center"
                                                value={formData.grade_level}
                                                onChange={handleChange}
                                                required
                                                disabled={isLoading}
                                            >
                                                <option value="">
                                                    -- Select Level --
                                                </option>
                                                <option value="11">
                                                    Grade 11
                                                </option>
                                                <option value="12">
                                                    Grade 12
                                                </option>
                                            </select>
                                        </div>
                                        <div className="col-12">
                                            <label className="form-label small fw-bold font-monospace">
                                                <i className="bi bi-calendar-event-fill me-1"></i>{" "}
                                                TERM{" "}
                                                <span className="text-danger ms-1">
                                                    *
                                                </span>
                                            </label>
                                            <select
                                                name="term"
                                                className="form-control fw-bold border-dark font-monospace text-center"
                                                value={formData.term}
                                                onChange={handleChange}
                                                required
                                                disabled={isLoading}
                                            >
                                                <option value="">
                                                    -- Select Term --
                                                </option>
                                                <option value="1st">
                                                    1st Term
                                                </option>
                                                <option value="2nd">
                                                    2nd Term
                                                </option>
                                                <option value="3rd">
                                                    3rd Term
                                                </option>
                                            </select>
                                        </div>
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
                                        className="btn border-2 border-dark fw-bold px-4 btn-press-retro d-flex align-items-center font-monospace text-dark"
                                        style={{
                                            backgroundColor: headerBgColor,
                                        }}
                                        disabled={isLoading}
                                    >
                                        {type === "create"
                                            ? "SUBMIT"
                                            : "SAVE CHANGES"}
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
                    type === "create"
                        ? "CREATING SUBJECT..."
                        : "SAVING CHANGES..."
                }
            />
        </>
    );
}
