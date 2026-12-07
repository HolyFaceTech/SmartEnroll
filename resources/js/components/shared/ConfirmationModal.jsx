import React, { useEffect } from "react";
import { createPortal } from "react-dom";

export default function ConfirmationModal({
    show,
    onConfirm,
    onCancel,
    title,
    message,
    confirmText = "CONFIRM",
    cancelText = "CANCEL",
    confirmColor = "#3F9AAE",
    iconClass,
    disabled = false,
    closeOnBackdrop = true,
    titleClassName = "",
    messageClassName = "",
}) {
    useEffect(() => {
        if (!show) return;
        const handleKeyDown = (e) => {
            if (e.key === "Escape" && !disabled) {
                onCancel?.();
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [show, disabled, onCancel]);

    if (!show) return null;

    return createPortal(
        <>
            <div
                className="modal-backdrop fade show"
                style={{ zIndex: 1060 }}
            ></div>
            <div
                className="modal fade show d-block"
                tabIndex="-1"
                role="dialog"
                aria-modal="true"
                style={{ zIndex: 1065 }}
                onClick={() => closeOnBackdrop && !disabled && onCancel?.()}
            >
                <div
                    className="modal-dialog modal-dialog-centered"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div
                        className="modal-content card-retro border-2 border-dark shadow-lg"
                        style={{ backgroundColor: "#FFE2AF" }}
                    >
                        <div
                            className="modal-header border-bottom border-dark"
                            style={{ backgroundColor: confirmColor }}
                        >
                            <h5
                                className={`modal-title fw-bold font-monospace text-dark ${titleClassName}`.trim()}
                            >
                                {title}
                            </h5>
                            <button
                                type="button"
                                className="btn-close"
                                onClick={onCancel}
                                disabled={disabled}
                                aria-label="Close"
                            ></button>
                        </div>
                        <div className="modal-body text-center py-5 px-4">
                            {iconClass && (
                                <i
                                    className={`bi ${iconClass} d-block mb-3`}
                                    style={{
                                        fontSize: "4.5rem",
                                        color: confirmColor,
                                        textShadow: "2px 2px 0 #000",
                                    }}
                                ></i>
                            )}
                            <div
                                className={`fs-5 mb-0 font-monospace text-dark ${messageClassName}`.trim()}
                            >
                                {message}
                            </div>
                        </div>
                        <div className="modal-footer border-top border-dark d-flex justify-content-center gap-2">
                            <button
                                type="button"
                                className="btn btn-dark fw-bold px-4 btn-press-retro font-monospace"
                                onClick={onCancel}
                                disabled={disabled}
                            >
                                {cancelText}
                            </button>
                            <button
                                type="button"
                                className="btn border-dark border-2 fw-bold px-4 btn-press-retro text-dark font-monospace"
                                style={{ backgroundColor: confirmColor }}
                                onClick={onConfirm}
                                disabled={disabled}
                            >
                                {confirmText}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </>,
        document.body,
    );
}
