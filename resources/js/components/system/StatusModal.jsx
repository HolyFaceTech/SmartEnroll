import React, { useEffect, useState } from "react";
import axios from "axios";
import Toast from "../../utils/toast";
import ConfirmationModal from "../shared/ConfirmationModal";
import Loading from "../../utils/Loading";

export default function StatusModal({
    show,
    type,
    selectedStatus,
    onClose,
    onSuccess,
    apiPrefix = "/api",
}) {
    const initialForm = {
        name: "",
        description: "",
    };

    const [formData, setFormData] = useState(initialForm);
    const [isLoading, setIsLoading] = useState(false);
    const [confirmConfig, setConfirmConfig] = useState({ show: false });

    useEffect(() => {
        if (type === "edit" && selectedStatus) {
            setFormData({
                name: selectedStatus.name || "",
                description: selectedStatus.description || "",
            });
        } else {
            setFormData(initialForm);
        }
    }, [type, selectedStatus, show]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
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

    const handleFormSubmit = (e) => {
        e.preventDefault();
        const actionName = type === "create" ? "CREATE" : "UPDATE";
        const btnColor = type === "create" ? "#3F9AAE" : "#F4D03F";
        const icon =
            type === "create" ? "bi-plus-square-fill" : "bi-pencil-square";

        const messageContent =
            type === "create" ? (
                "Are you sure you want to create this new system status?"
            ) : (
                <>
                    Are you sure you want to update the records of <br />{" "}
                    <strong>{formData.name}</strong>?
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

    const executeSubmit = async () => {
        setConfirmConfig({ show: false });
        setIsLoading(true);

        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");
        const headers = { Authorization: `Bearer ${token}` };

        try {
            if (type === "create") {
                const res = await axios.post(
                    `${apiPrefix}/statuses`,
                    formData,
                    { headers },
                );
                Toast.fire({
                    icon: "success",
                    title: res.data.message || "Status Created Successfully!",
                });
            } else {
                const res = await axios.put(
                    `${apiPrefix}/statuses/${selectedStatus.id}`,
                    formData,
                    { headers },
                );
                Toast.fire({
                    icon: "success",
                    title: res.data.message || "Status Updated Successfully!",
                });
            }
            if (onSuccess) onSuccess();
            onClose();
        } catch (error) {
            let msg = "Action Failed";
            if (error.response?.status === 422)
                msg = Object.values(error.response.data.errors)
                    .flat()
                    .join("\n");
            else if (error.response?.data?.message)
                msg = error.response.data.message;
            Toast.fire({ icon: "error", title: msg });
        } finally {
            setIsLoading(false);
        }
    };

    const handleConfirmAction = () => {
        if (confirmConfig.isSubmitType) {
            executeSubmit();
        } else {
            setConfirmConfig({ show: false });
            onClose();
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
                                <i
                                    className={`bi ${type === "create" ? "bi-plus-square-fill" : "bi-pencil-square"} me-2`}
                                ></i>
                                {type === "create"
                                    ? "CREATE STATUS"
                                    : "UPDATE STATUS"}
                            </h5>
                            <button
                                type="button"
                                className={`btn-close ${!isUpdate ? "btn-close-white" : ""}`}
                                onClick={handleSafeClose}
                                disabled={isLoading}
                            ></button>
                        </div>
                        <div className="modal-body bg-light">
                            <form onSubmit={handleFormSubmit}>
                                <div className="card border-2 border-dark mb-4">
                                    <div className="card-header border-bottom border-dark bg-white fw-bold font-monospace">
                                        <i className="bi bi-clipboard-data-fill me-2"></i>{" "}
                                        STATUS DETAILS
                                    </div>
                                    <div className="card-body row g-3">
                                        <div className="col-md-12">
                                            <label className="form-label small fw-bold font-monospace">
                                                <i className="bi bi-tag-fill me-1"></i>{" "}
                                                STATUS NAME{" "}
                                                <span className="text-danger ms-1">
                                                    *
                                                </span>
                                            </label>
                                            <input
                                                type="text"
                                                name="name"
                                                className="form-control border-dark"
                                                placeholder="e.g., Server Update"
                                                value={formData.name}
                                                onChange={handleChange}
                                                required
                                            />
                                        </div>
                                        <div className="col-md-12">
                                            <label className="form-label small fw-bold font-monospace">
                                                <i className="bi bi-card-text me-1"></i>{" "}
                                                DESCRIPTION{" "}
                                                <span className="text-danger ms-1">
                                                    *
                                                </span>
                                            </label>
                                            <textarea
                                                name="description"
                                                className="form-control border-dark"
                                                rows="3"
                                                placeholder="Brief description of this status..."
                                                value={formData.description}
                                                onChange={handleChange}
                                                required
                                            ></textarea>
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
                                        className={`btn border-2 border-dark fw-bold px-4 btn-press-retro d-flex align-items-center font-monospace ${!isUpdate ? "text-white" : "text-dark"}`}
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
                show={confirmConfig.show}
                title={confirmConfig.title}
                message={confirmConfig.message}
                confirmText={confirmConfig.confirmText}
                confirmColor={confirmConfig.confirmColor}
                iconClass={confirmConfig.iconClass}
                onCancel={() => setConfirmConfig({ show: false })}
                onConfirm={handleConfirmAction}
            />
            <Loading
                show={isLoading}
                message={
                    type === "create"
                        ? "CREATING STATUS..."
                        : "SAVING CHANGES..."
                }
            />
        </>
    );
}
