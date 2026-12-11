import React, { useState, useRef } from "react";
import axios from "axios";
import ReCAPTCHA from "react-google-recaptcha";
import { Link } from "react-router-dom";
import TermsModal from "../../components/shared/TermsModal";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";

export default function ForgotPassword() {
    const [email, setEmail] = useState("");
    const [showTerms, setShowTerms] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const recaptchaRef = useRef();

    const handleSubmit = async (e) => {
        e.preventDefault();

        const token = recaptchaRef.current
            ? recaptchaRef.current.getValue()
            : null;
        if (!token) {
            return Toast.fire({
                icon: "warning",
                title: "Please verify that you are not a robot.",
            });
        }

        setIsLoading(true);
        try {
            await axios.post("/api/forgot-password", {
                email,
                recaptcha_token: token,
            });

            Toast.fire({
                icon: "success",
                title: "Reset link has been sent to your email!",
            });
            setEmail("");
            if (recaptchaRef.current) recaptchaRef.current.reset();
        } catch (error) {
            Toast.fire({
                icon: "error",
                title: error.response?.data?.message || "Something went wrong.",
            });
            if (recaptchaRef.current) recaptchaRef.current.reset();
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <Loading show={isLoading} message="SENDING RESET LINK..." />

            <div
                className="auth-form-container card-retro p-4 bg-white fade-in w-100"
                style={{ maxWidth: "450px" }}
            >
                <div className="mb-4">
                    <Link
                        to="/login"
                        className="btn btn-sm btn-outline-dark rounded-0 mb-3 font-monospace fw-bold"
                    >
                        <i className="bi bi-arrow-left"></i> Back to Login
                    </Link>
                    <div className="d-flex align-items-center gap-3 mt-1 mb-2">
                        <div
                            className="bg-white p-1 border border-2 border-dark rounded-circle flex-shrink-0 d-flex align-items-center justify-content-center overflow-hidden"
                            style={{
                                width: "46px",
                                height: "46px",
                                boxShadow: "2px 2px 0 #000",
                            }}
                        >
                            <img
                                src="/images/logo.png"
                                alt="Logo"
                                className="w-100 h-100"
                                style={{ objectFit: "contain" }}
                            />
                        </div>
                        <h2
                            className="fw-900 text-uppercase lh-1 font-monospace mb-0"
                            style={{
                                color: "#F96E5B",
                                fontSize: "1.60rem",
                                letterSpacing: "1px",
                                textShadow: "2px 2px 0 #000",
                            }}
                        >
                            Forgot Password?
                        </h2>
                    </div>
                    <p className="text-muted small font-monospace mb-0">
                        Enter your registered email address and we'll send you a
                        link to reset your password.
                    </p>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="mb-3">
                        <label className="fw-bold small mb-1 font-monospace">
                            <i className="bi bi-envelope-at-fill me-1"></i>{" "}
                            REGISTERED EMAIL{" "}
                            <span className="text-danger">*</span>
                        </label>
                        <input
                            type="email"
                            className="form-control"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="e.g., example@gmail.com"
                            required
                            disabled={isLoading}
                        />
                    </div>

                    <div className="mb-4 d-flex justify-content-center">
                        <ReCAPTCHA
                            ref={recaptchaRef}
                            sitekey={import.meta.env.VITE_RECAPTCHA_SITE_KEY}
                        />
                    </div>

                    <button
                        type="submit"
                        className="btn btn-retro btn-press-retro border-2 border-dark fw-bold w-100 py-3 font-monospace"
                        disabled={isLoading}
                    >
                        SEND RESET LINK
                    </button>
                </form>

                <div className="d-flex justify-content-between align-items-center mt-4 font-monospace">
                    <p className="small text-muted mb-0">
                        © {new Date().getFullYear()} SmartEnroll.v2 System
                    </p>
                    <div className="d-flex align-items-center gap-2">
                        <button
                            type="button"
                            className="btn btn-link text-dark text-decoration-none p-0 d-flex align-items-center"
                            onClick={() => setShowTerms(true)}
                            disabled={isLoading}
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
