import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import ReCAPTCHA from "react-google-recaptcha";
import TermsModal from "../../components/TermsModal";
import AuthHelpModal from "../../components/AuthHelpModal";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";

export default function Login() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [remember, setRemember] = useState(false);

    const [showPassword, setShowPassword] = useState(false);
    const [showTerms, setShowTerms] = useState(false);
    const [showHelp, setShowHelp] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const recaptchaRef = useRef();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    useEffect(() => {
        const token =
            localStorage.getItem("token") || sessionStorage.getItem("token");
        const userStr =
            localStorage.getItem("user") || sessionStorage.getItem("user");

        if (token && userStr) {
            try {
                const user = JSON.parse(userStr);
                if (user.role === "admin") return navigate("/admin/dashboard");
                if (user.role === "head") return navigate("/head/dashboard");
                if (user.role === "staff") return navigate("/staff/dashboard");
            } catch {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("user");
            }
        }

        const status = searchParams.get("status");
        const verificationNeeded = searchParams.get("needs_verification");
        const emailParam = searchParams.get("email");

        if (status === "verified") {
            Toast.fire({
                icon: "success",
                title: "Email successfully verified! You may now login.",
                timer: 5000,
            });
            window.history.replaceState({}, document.title, "/login");
        } else if (status === "already_verified") {
            Toast.fire({
                icon: "info",
                title: "Email is already verified. Login to continue.",
            });
            window.history.replaceState({}, document.title, "/login");
        } else if (status === "invalid") {
            Toast.fire({
                icon: "error",
                title: "Invalid or expired verification link.",
            });
            window.history.replaceState({}, document.title, "/login");
        } else if (status === "error") {
            Toast.fire({
                icon: "error",
                title: "Unable to process your verification due to a server error. Please try again.",
            });
            window.history.replaceState({}, document.title, "/login");
        } else if (status === "reset_inactive") {
            Toast.fire({
                icon: "warning",
                title: "Password updated! However, your account is currently inactive. Please contact the administrator.",
                timer: 6000,
            });
            window.history.replaceState({}, document.title, "/login");
        } else if (status === "reset_maintenance") {
            Toast.fire({
                icon: "warning",
                title: "Password updated! However, the system is currently under maintenance. Please try logging in once access is restored.",
                timer: 6000,
            });
            window.history.replaceState({}, document.title, "/login");
        } else if (status === "verified_inactive") {
            Toast.fire({
                icon: "warning",
                title: "Email verified! However, your account is currently inactive. Please contact the administrator.",
                timer: 6000,
            });
            window.history.replaceState({}, document.title, "/login");
        } else if (status === "session_expired") {
            Toast.fire({
                icon: "info",
                title: "Your session has expired or was logged out. Please sign in again.",
                timer: 5000,
            });
            window.history.replaceState({}, document.title, "/login");
        }

        if (verificationNeeded === "1" && emailParam) {
            navigate(`/verify-email?email=${encodeURIComponent(emailParam)}`);
        }
    }, [searchParams, navigate]);

    const handleLogin = async (e) => {
        e.preventDefault();

        const token = recaptchaRef.current.getValue();
        if (!token) {
            Toast.fire({
                icon: "warning",
                title: "Please verify that you are not a robot.",
            });
            return;
        }

        setIsLoading(true);

        try {
            await axios.get("/sanctum/csrf-cookie");
            const response = await axios.post("/api/login", {
                email,
                password,
                recaptcha_token: token,
            });

            if (response.status === 200) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("user");

                if (remember) {
                    localStorage.setItem("token", response.data.access_token);
                    localStorage.setItem(
                        "user",
                        JSON.stringify(response.data.user),
                    );
                } else {
                    sessionStorage.setItem("token", response.data.access_token);
                    sessionStorage.setItem(
                        "user",
                        JSON.stringify(response.data.user),
                    );
                }

                Toast.fire({ icon: "success", title: "Login successful!" });

                const role = response.data.role;

                setTimeout(() => {
                    if (role === "admin")
                        window.location.href = "/admin/dashboard";
                    else if (role === "head")
                        window.location.href = "/head/dashboard";
                    else if (role === "staff")
                        window.location.href = "/staff/dashboard";
                    else
                        Toast.fire({
                            icon: "error",
                            title: "Unauthorized Access.",
                        });
                }, 1000);
            }
        } catch (error) {
            if (
                error.response?.status === 403 &&
                error.response?.data?.needs_verification
            ) {
                navigate(`/verify-email?email=${encodeURIComponent(email)}`);
            } else if (error.response?.status === 503) {
                Toast.fire({
                    icon: "warning",
                    title:
                        error.response?.data?.message ||
                        "System is currently under maintenance. Only administrators can log in.",
                    timer: 6000,
                });
                if (recaptchaRef.current) recaptchaRef.current.reset();
            } else {
                Toast.fire({
                    icon: "error",
                    title:
                        error.response?.data?.message || "Invalid credentials.",
                });
                if (recaptchaRef.current) recaptchaRef.current.reset();
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <Loading show={isLoading} message="LOGGING IN..." />

            <div
                className="auth-form-container card-retro p-4 bg-white fade-in w-100"
                style={{ maxWidth: "450px" }}
            >
                <div className="mb-4">
                    <div className="d-flex align-items-center gap-3 mb-2">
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
                            Sign In
                        </h2>
                    </div>
                    <p className="text-muted small font-monospace mb-0">
                        Please enter your credentials to access your account.
                    </p>
                </div>

                <form onSubmit={handleLogin}>
                    <div className="mb-3">
                        <label className="fw-bold small mb-1 font-monospace">
                            <i className="bi bi-envelope-at-fill me-1"></i>{" "}
                            EMAIL ADDRESS <span className="text-danger">*</span>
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

                    <div className="mb-3">
                        <label className="fw-bold small mb-1 font-monospace">
                            <i className="bi bi-key-fill me-1"></i> PASSWORD{" "}
                            <span className="text-danger">*</span>
                        </label>
                        <div className="position-relative">
                            <input
                                type={showPassword ? "text" : "password"}
                                className="form-control pe-5"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                required
                                disabled={isLoading}
                            />
                            <span
                                className="position-absolute d-flex align-items-center h-100"
                                style={{
                                    right: "15px",
                                    top: "0",
                                    cursor: "pointer",
                                    color: "#666",
                                }}
                                onClick={() =>
                                    !isLoading && setShowPassword(!showPassword)
                                }
                            >
                                <i
                                    className={`bi ${showPassword ? "bi-eye-slash-fill" : "bi-eye-fill"} fs-5`}
                                ></i>
                            </span>
                        </div>
                    </div>

                    <div className="d-flex justify-content-between align-items-center mb-4">
                        <div className="form-check">
                            <input
                                type="checkbox"
                                className="form-check-input border-dark"
                                id="rememberMe"
                                checked={remember}
                                onChange={(e) => setRemember(e.target.checked)}
                                disabled={isLoading}
                            />
                            <label
                                className="form-check-label small fw-bold font-monospace"
                                htmlFor="rememberMe"
                            >
                                Remember me
                            </label>
                        </div>
                        <Link
                            to="/forgot-password"
                            style={{ color: "#F96E5B", fontWeight: "bold" }}
                            className="font-monospace text-decoration-none"
                        >
                            Forgot Password?
                        </Link>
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
                        ACCESS PORTAL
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
                        <button
                            type="button"
                            className="btn btn-link text-primary text-decoration-none p-0 d-flex align-items-center"
                            onClick={() => setShowHelp(true)}
                            disabled={isLoading}
                            title="Help"
                            aria-label="Help"
                        >
                            <i
                                className="bi bi-question-circle-fill fs-6"
                                style={{
                                    textShadow: "1px 1px 0 #000",
                                }}
                            ></i>
                        </button>
                    </div>
                </div>

                <TermsModal
                    show={showTerms}
                    handleClose={() => setShowTerms(false)}
                />
                <AuthHelpModal
                    show={showHelp}
                    onClose={() => setShowHelp(false)}
                />
            </div>
        </>
    );
}
