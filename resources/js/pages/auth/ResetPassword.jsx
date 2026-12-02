import React, { useState } from "react";
import axios from "axios";
import {
    useNavigate,
    useSearchParams,
    useParams,
    Link,
} from "react-router-dom";
import TermsModal from "../../components/TermsModal";
import AuthHelpModal from "../../components/AuthHelpModal";
import Toast from "../../utils/toast";
import Loading from "../../utils/Loading";

export default function ResetPassword() {
    const { token } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const [email] = useState(searchParams.get("email") || "");
    const [password, setPassword] = useState("");
    const [passwordConfirmation, setPasswordConfirmation] = useState("");
    const [passwordStrength, setPasswordStrength] = useState({
        text: "",
        color: "",
    });

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [showTerms, setShowTerms] = useState(false);
    const [showHelp, setShowHelp] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const evaluatePassword = (pass) => {
        setPassword(pass);
        const hasUpper = /[A-Z]/.test(pass);
        const hasLower = /[a-z]/.test(pass);
        const hasNumber = /[0-9]/.test(pass);
        const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(pass);
        const isLong = pass.length >= 8;

        const rulesMet = [
            hasUpper,
            hasLower,
            hasNumber,
            hasSpecial,
            isLong,
        ].filter(Boolean).length;

        if (rulesMet <= 2)
            setPasswordStrength({ text: "Weak", color: "text-danger" });
        else if (rulesMet <= 4)
            setPasswordStrength({ text: "Fair", color: "text-warning" });
        else setPasswordStrength({ text: "Strong", color: "text-success" });
    };

    const handleReset = async (e) => {
        e.preventDefault();
        setIsLoading(true);

        try {
            const response = await axios.post("/api/reset-password", {
                token,
                email,
                password,
                password_confirmation: passwordConfirmation,
            });

            if (response.status === 200) {
                const {
                    token: newToken,
                    user,
                    role,
                    verified,
                    is_active,
                    maintenance,
                } = response.data;

                localStorage.removeItem("token");
                localStorage.removeItem("user");
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("user");

                if (verified && is_active && !maintenance && newToken) {
                    localStorage.setItem("token", newToken);
                    localStorage.setItem("user", JSON.stringify(user));

                    Toast.fire({
                        icon: "success",
                        title: "Password updated! Entering Dashboard...",
                        timer: 2000,
                    });
                    setTimeout(() => {
                        if (role === "admin")
                            window.location.href = "/admin/dashboard";
                        else if (role === "head")
                            window.location.href = "/head/dashboard";
                        else if (role === "staff")
                            window.location.href = "/staff/dashboard";
                        else window.location.href = "/login";
                    }, 2000);
                } else if (!verified) {
                    Toast.fire({
                        icon: "warning",
                        title: "Password updated. Please verify your email first.",
                        timer: 2500,
                    });
                    setTimeout(
                        () =>
                            navigate(
                                `/verify-email?email=${encodeURIComponent(email)}`,
                                { replace: true },
                            ),
                        2000,
                    );
                } else if (!is_active) {
                    navigate("/login?status=reset_inactive", { replace: true });
                } else if (maintenance) {
                    navigate("/login?status=reset_maintenance", {
                        replace: true,
                    });
                } else {
                    navigate("/login", { replace: true });
                }
            }
        } catch (error) {
            Toast.fire({
                icon: "error",
                title:
                    error.response?.data?.message ||
                    "Failed to reset password.",
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <Loading show={isLoading} message="UPDATING PASSWORD..." />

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
                            Set New Password
                        </h2>
                    </div>
                    <p className="text-muted small font-monospace mb-0">
                        Please enter your new password below.
                    </p>
                </div>

                <form onSubmit={handleReset}>
                    <div className="mb-3">
                        <label className="fw-bold small mb-1 font-monospace">
                            <i className="bi bi-envelope-at-fill me-1"></i>{" "}
                            EMAIL ADDRESS
                        </label>
                        <input
                            type="email"
                            className="form-control bg-light fw-bold"
                            value={email}
                            readOnly
                            disabled
                        />
                    </div>

                    <div className="mb-2">
                        <label className="fw-bold small mb-1 font-monospace d-flex justify-content-between">
                            <span>
                                <i className="bi bi-key-fill me-1"></i> NEW
                                PASSWORD <span className="text-danger">*</span>
                            </span>
                            {password && (
                                <span
                                    className={`small fw-bold ${passwordStrength.color}`}
                                >
                                    {passwordStrength.text}
                                </span>
                            )}
                        </label>
                        <div className="position-relative">
                            <input
                                type={showPassword ? "text" : "password"}
                                className="form-control pe-5"
                                value={password}
                                onChange={(e) =>
                                    evaluatePassword(e.target.value)
                                }
                                placeholder="Create new password"
                                required
                                minLength="8"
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
                    <small
                        className="d-block text-muted mb-3 font-monospace fst-italic"
                        style={{ fontSize: "0.75rem" }}
                    >
                        <i className="bi bi-info-circle-fill"></i> Password must
                        be at least 8 characters long, containing 1 Uppercase
                        letter, 1 lowercase letter, 1 number, and 1 special
                        character.
                    </small>

                    <div className="mb-4">
                        <label className="fw-bold small mb-1 font-monospace">
                            <i className="bi bi-key-fill me-1"></i> CONFIRM
                            PASSWORD <span className="text-danger">*</span>
                        </label>
                        <div className="position-relative">
                            <input
                                type={showConfirm ? "text" : "password"}
                                className="form-control pe-5"
                                value={passwordConfirmation}
                                onChange={(e) =>
                                    setPasswordConfirmation(e.target.value)
                                }
                                placeholder="Repeat new password"
                                required
                                minLength="8"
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
                                    !isLoading && setShowConfirm(!showConfirm)
                                }
                            >
                                <i
                                    className={`bi ${showConfirm ? "bi-eye-slash-fill" : "bi-eye-fill"} fs-5`}
                                ></i>
                            </span>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn btn-retro btn-press-retro border-2 border-dark fw-bold w-100 py-3 font-monospace"
                        disabled={isLoading}
                    >
                        UPDATE PASSWORD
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
