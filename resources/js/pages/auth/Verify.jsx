import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import TermsModal from "../../components/shared/TermsModal";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";

export default function Verify() {
    const [searchParams] = useSearchParams();
    const email = searchParams.get("email") || "";
    const [showTerms, setShowTerms] = useState(false);
    const [isResending, setIsResending] = useState(false);

    const handleResend = async () => {
        if (!email)
            return Toast.fire({ icon: "error", title: "No email provided." });
        setIsResending(true);
        try {
            const response = await axios.post("/api/email/resend", { email });
            Toast.fire({
                icon: "success",
                title:
                    response.data?.message ||
                    "Verification link sent! Check your inbox.",
            });
        } catch (error) {
            Toast.fire({
                icon: "error",
                title:
                    error.response?.data?.message ||
                    "Failed to send verification email.",
            });
        } finally {
            setIsResending(false);
        }
    };

    return (
        <>
            <Loading show={isResending} message="SENDING VERIFICATION..." />

            <div
                className="auth-form-container card-retro p-4 bg-white fade-in w-100"
                style={{ maxWidth: "450px" }}
            >
                <div className="mb-2">
                    <Link
                        to="/login"
                        className="btn btn-sm btn-outline-dark rounded-0 font-monospace fw-bold"
                    >
                        <i className="bi bi-arrow-left"></i> Back to Login
                    </Link>
                </div>

                <div className="text-center py-3">
                    <div className="mb-3 text-warning">
                        <i
                            className="bi bi-envelope-exclamation-fill"
                            style={{ fontSize: "4rem" }}
                        ></i>
                    </div>
                    <h3
                        className="fw-bold mb-3 font-monospace"
                        style={{ color: "#3F9AAE" }}
                    >
                        Verify Your Email
                    </h3>
                    <p className="text-muted mb-4 font-monospace">
                        Your account <strong>{email}</strong> is not yet
                        verified.
                        <br />
                        Please check your email inbox.
                    </p>

                    <button
                        type="button"
                        onClick={handleResend}
                        className="btn btn-retro btn-press-retro border-2 border-dark fw-bold w-100 py-3 font-monospace"
                        disabled={isResending}
                    >
                        RESEND VERIFICATION LINK
                    </button>
                </div>

                <div className="d-flex justify-content-between align-items-center mt-4 font-monospace">
                    <p className="small text-muted mb-0">
                        © {new Date().getFullYear()} SmartEnroll.v2 System
                    </p>
                    <div className="d-flex align-items-center gap-2">
                        <button
                            type="button"
                            className="btn btn-link text-dark text-decoration-none p-0 d-flex align-items-center"
                            onClick={() => setShowTerms(true)}
                            disabled={isResending}
                            title="Terms & Policy"
                            aria-label="Terms & Policy"
                        >
                            <i
                                className="bi bi-shield-lock-fill fs-6"
                                style={{
                                    color: "#F4D03F",
                                    textShadow: "1px 1px 0 #000",
                                }}
                            ></i>
                        </button>
                        <Link
                            to="/auth-help"
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`btn btn-link text-primary text-decoration-none p-0 d-flex align-items-center ${
                                isLoading ? "disabled" : ""
                            }`}
                            aria-disabled={isLoading}
                            tabIndex={isLoading ? -1 : 0}
                            onClick={(e) => {
                                if (isLoading) e.preventDefault();
                            }}
                            title="Help & Guide"
                            aria-label="Help & Guide"
                        >
                            <i
                                className="bi bi-question-circle-fill fs-6"
                                style={{
                                    textShadow: "1px 1px 0 #000",
                                }}
                            ></i>
                        </Link>
                    </div>
                </div>

                <TermsModal
                    show={showTerms}
                    handleClose={() => setShowTerms(false)}
                />
            </div>
        </>
    );
}
