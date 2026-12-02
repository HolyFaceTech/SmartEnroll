import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

const TOAST_STYLE = "slim";

const VARIANTS = {
    success: {
        label: "SUCCESS",
        iconClass: "bi-check-circle-fill",
    },
    error: {
        label: "ERROR",
        iconClass: "bi-x-circle-fill",
    },
    warning: {
        label: "WARNING",
        iconClass: "bi-exclamation-triangle-fill",
    },
    info: {
        label: "INFO",
        iconClass: "bi-info-circle-fill",
    },
};

function ToastItem({ toast, onRemove }) {
    const [isPaused, setIsPaused] = useState(false);
    const [isExiting, setIsExiting] = useState(false);
    const closingRef = useRef(false);

    const variantKey = VARIANTS[toast.icon] ? toast.icon : "info";
    const variant = VARIANTS[variantKey];
    const duration = toast.timer ?? 3000;
    const showProgress = toast.timerProgressBar !== false && duration > 0;
    const layout = toast.styleVariant || TOAST_STYLE;

    const handleClose = () => {
        if (closingRef.current) return;
        closingRef.current = true;
        setIsExiting(true);
        setTimeout(() => {
            onRemove(toast.id);
            toast.resolve?.({ isDismissed: true });
        }, 180);
    };

    useEffect(() => {
        if (showProgress || duration <= 0 || isPaused) return;
        const timerId = setTimeout(handleClose, duration);
        return () => clearTimeout(timerId);
    }, [showProgress, duration, isPaused]);

    return (
        <div
            role="alert"
            className={`retro-toast retro-toast--${layout} retro-toast--${variantKey} ${isExiting ? "is-exiting" : ""}`}
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
        >
            {layout === "window" ? (
                <>
                    <div className="retro-toast__header">
                        <span className="retro-toast__badge">
                            <i className={`bi ${variant.iconClass}`}></i>
                            {variant.label}
                        </span>
                        <button
                            type="button"
                            className="retro-toast__close"
                            aria-label="Close notification"
                            onClick={handleClose}
                        >
                            <i className="bi bi-x-lg"></i>
                        </button>
                    </div>

                    <div className="retro-toast__body">
                        {toast.title && (
                            <p className="retro-toast__title">{toast.title}</p>
                        )}
                        {toast.text && (
                            <p className="retro-toast__text">{toast.text}</p>
                        )}
                    </div>
                </>
            ) : (
                <div className="retro-toast__slim-row">
                    <i
                        className={`bi ${variant.iconClass} retro-toast__slim-icon`}
                    ></i>

                    <div className="retro-toast__content">
                        {toast.title && (
                            <p className="retro-toast__title">{toast.title}</p>
                        )}
                        {toast.text && (
                            <p className="retro-toast__text">{toast.text}</p>
                        )}
                    </div>

                    <button
                        type="button"
                        className="retro-toast__close"
                        aria-label="Close notification"
                        onClick={handleClose}
                    >
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>
            )}

            {showProgress && (
                <div className="retro-toast__progress-track">
                    <div
                        className="retro-toast__progress-bar"
                        style={{
                            animationDuration: `${duration}ms`,
                            animationPlayState: isPaused ? "paused" : "running",
                        }}
                        onAnimationEnd={handleClose}
                    />
                </div>
            )}
        </div>
    );
}

let listeners = [];
let toastList = [];
let rootInstance = null;

const notify = () => {
    listeners.forEach((fn) => fn([...toastList]));
};

const removeToast = (id) => {
    toastList = toastList.filter((t) => t.id !== id);
    notify();
};

function ToastContainer() {
    const [toasts, setToasts] = useState(toastList);

    useEffect(() => {
        listeners.push(setToasts);
        return () => {
            listeners = listeners.filter((fn) => fn !== setToasts);
        };
    }, []);

    return (
        <div className="retro-toast-container">
            {toasts.map((t) => (
                <ToastItem key={t.id} toast={t} onRemove={removeToast} />
            ))}
        </div>
    );
}

const ensureMounted = () => {
    if (typeof document === "undefined") return;

    if (!rootInstance) {
        let mountNode = document.getElementById("custom-toast-root");
        if (!mountNode) {
            mountNode = document.createElement("div");
            mountNode.id = "custom-toast-root";
            document.body.appendChild(mountNode);
        }
        rootInstance = createRoot(mountNode);
        rootInstance.render(<ToastContainer />);
    }
};

const Toast = {
    fire(options, text, icon) {
        ensureMounted();

        const config =
            typeof options === "string"
                ? { title: options, text, icon }
                : options || {};

        return new Promise((resolve) => {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            toastList = [
                ...toastList,
                {
                    id,
                    icon: config.icon || "info",
                    title: config.title || "",
                    text: config.text || "",
                    timer: config.timer ?? 3000,
                    timerProgressBar: config.timerProgressBar ?? true,
                    styleVariant: config.styleVariant,
                    resolve,
                },
            ];
            notify();
        });
    },

    success(title, text = "") {
        return this.fire({ icon: "success", title, text });
    },
    error(title, text = "") {
        return this.fire({ icon: "error", title, text });
    },
    warning(title, text = "") {
        return this.fire({ icon: "warning", title, text });
    },
    info(title, text = "") {
        return this.fire({ icon: "info", title, text });
    },
};

export default Toast;
