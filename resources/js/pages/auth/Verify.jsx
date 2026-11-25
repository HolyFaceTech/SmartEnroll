import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";

export default function Verify() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const email = searchParams.get("email") || "";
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
                <div className="text-center py-4">
                    <div className="mb-4 text-warning">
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
                        onClick={handleResend}
                        className="btn btn-retro btn-press-retro border-2 border-dark fw-bold w-100 py-3 mb-3 font-monospace"
                        disabled={isResending}
                    >
                        RESEND VERIFICATION LINK
                    </button>

                    <button
                        onClick={() => navigate("/login")}
                        className="btn btn-link text-dark fw-bold text-decoration-none font-monospace"
                    >
                        <i className="bi bi-arrow-left"></i> Back to Login
                    </button>
                </div>

                <p className="text-center small text-muted font-monospace">
                    © {new Date().getFullYear()} SmartEnroll.v2 System
                </p>
            </div>
        </>
    );
}
