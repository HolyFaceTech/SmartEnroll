import React, { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
    getAuthSession,
    getDashboardPathByRole,
} from "../../utils/authSession";

export default function NotFound() {
    const location = useLocation();
    const [imgError, setImgError] = useState(false);

    const { primaryPath, primaryLabel, primaryIcon } = useMemo(() => {
        const session = getAuthSession();
        if (session?.token && session?.user?.role) {
            const dashboardPath = getDashboardPathByRole(session.user.role);
            if (dashboardPath && dashboardPath !== "/login") {
                return {
                    primaryPath: dashboardPath,
                    primaryLabel: "BACK TO DASHBOARD",
                    primaryIcon: "bi-speedometer2",
                };
            }
        }

        return {
            primaryPath: "/",
            primaryLabel: "BACK TO HOME",
            primaryIcon: "bi-house-door-fill",
        };
    }, []);

    const gridBgStyle = {
        backgroundImage: `
            linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px)
        `,
        backgroundSize: "20px 20px",
    };

    return (
        <div className="container-fluid p-0">
            <div className="row g-0 min-vh-100">
                <div
                    className="col-lg-5 d-none d-lg-flex flex-column justify-content-center align-items-center p-5 border-end border-3 border-dark"
                    style={{
                        backgroundColor: "var(--color-primary)",
                        ...gridBgStyle,
                    }}
                >
                    <div className="d-flex align-items-center gap-3 mb-4">
                        <div
                            className="bg-white p-1 border border-2 border-dark rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                            style={{
                                width: "60px",
                                height: "60px",
                                boxShadow: "3px 3px 0 #000",
                            }}
                        >
                            <img
                                src="/images/logo.png"
                                alt="SmartEnroll Logo"
                                style={{ width: "100%", height: "auto" }}
                            />
                        </div>
                        <div>
                            <h1
                                className="fw-bold mb-0 text-white text-uppercase font-monospace"
                                style={{
                                    textShadow: "3px 3px 0 #000",
                                    letterSpacing: "1px",
                                }}
                            >
                                SMARTENROLL
                            </h1>
                            <span
                                className="d-block font-monospace fw-bold"
                                style={{
                                    fontSize: "0.78rem",
                                    letterSpacing: "1.5px",
                                    color: "#F4D03F",
                                }}
                            >
                                OFFICIAL HFJLSJI ENROLLMENT SYSTEM
                            </span>
                        </div>
                    </div>

                    {!imgError && (
                        <img
                            src="/images/404.svg"
                            alt="404 Page Not Found Illustration"
                            onError={() => setImgError(true)}
                            className="img-fluid fade-in my-3"
                            style={{
                                maxWidth: "82%",
                                maxHeight: "340px",
                                width: "auto",
                                objectFit: "contain",
                                filter: "drop-shadow(4px 4px 0 #000)",
                            }}
                        />
                    )}

                    <p className="mt-4 mb-0 font-monospace small text-white opacity-75">
                        &copy; {new Date().getFullYear()} SmartEnroll.v2 System
                    </p>
                </div>

                <div
                    className="col-12 col-lg-7 d-flex flex-column justify-content-center align-items-center p-4 p-lg-5"
                    style={{
                        backgroundColor: "var(--color-bg)",
                        ...gridBgStyle,
                    }}
                >
                    <div
                        className="card-retro bg-white p-4 p-md-5 w-100 fade-in"
                        style={{
                            maxWidth: "480px",
                            border: "3px solid #000",
                        }}
                    >
                        <div className="d-flex d-lg-none align-items-center justify-content-between pb-3 mb-4 border-bottom border-2 border-dark">
                            <div className="d-flex align-items-center gap-2">
                                <div
                                    className="bg-white p-1 border border-2 border-dark rounded-circle d-flex align-items-center justify-content-center"
                                    style={{
                                        width: "38px",
                                        height: "38px",
                                        boxShadow: "2px 2px 0 #000",
                                    }}
                                >
                                    <img
                                        src="/images/logo.png"
                                        alt="SmartEnroll Logo"
                                        style={{
                                            width: "100%",
                                            height: "auto",
                                        }}
                                    />
                                </div>
                                <span
                                    className="fw-900 text-uppercase lh-1 font-monospace mb-0"
                                    style={{
                                        color: "#F96E5B",
                                        fontSize: "1.60rem",
                                        letterSpacing: "1px",
                                        textShadow: "2px 2px 0 #000",
                                    }}
                                >
                                    ERROR 404
                                </span>
                            </div>
                        </div>

                        <div className="d-flex align-items-center gap-3 mb-3">
                            <div
                                className="d-flex align-items-center justify-content-center border border-2 border-dark text-white flex-shrink-0"
                                style={{
                                    width: "48px",
                                    height: "48px",
                                    backgroundColor: "var(--color-danger)",
                                    boxShadow: "3px 3px 0 #000",
                                    borderRadius: "8px",
                                }}
                            >
                                <i className="bi bi-signpost-split-fill fs-4"></i>
                            </div>
                            <div>
                                <h3 className="fw-bold font-monospace text-uppercase text-dark mb-0">
                                    PAGE NOT FOUND
                                </h3>
                                <small className="font-monospace text-muted">
                                    The requested link is unavailable
                                </small>
                            </div>
                        </div>

                        <p className="small text-muted font-monospace mb-4">
                            This page may have been moved, removed, or the
                            address was typed incorrectly.
                        </p>

                        <div
                            className="px-3 py-2 mb-4 border border-2 border-dark font-monospace small d-flex align-items-center gap-2"
                            style={{
                                backgroundColor: "#fffdf7",
                                borderRadius: "6px",
                            }}
                        >
                            <i className="bi bi-link-45deg fs-5 text-retro-danger flex-shrink-0"></i>
                            <div className="text-truncate">
                                <span className="text-muted fw-bold me-1">
                                    PATH:
                                </span>
                                <span
                                    className="text-dark fw-bold"
                                    title={location.pathname}
                                >
                                    {location.pathname}
                                </span>
                            </div>
                        </div>

                        <Link
                            to={primaryPath}
                            className="btn btn-retro btn-press-retro border-2 border-dark fw-bold w-100 py-3 font-monospace text-decoration-none d-inline-flex align-items-center justify-content-center"
                        >
                            <i className={`bi ${primaryIcon} me-2`}></i>
                            {primaryLabel}
                        </Link>
                    </div>

                    <p className="d-lg-none mt-4 mb-0 font-monospace small text-dark opacity-75">
                        &copy; {new Date().getFullYear()} SmartEnroll.v2 System
                    </p>
                </div>
            </div>
        </div>
    );
}
