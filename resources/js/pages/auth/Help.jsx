import React from "react";
import HelpCenterShell from "../../components/help/HelpCenterShell";

const AUTH_QUICK_FACTS = [
    {
        icon: "bi-shield-lock-fill",
        label: "Supported Roles",
        value: "Admin, Head & Staff Portals",
    },
    {
        icon: "bi-speedometer",
        label: "Rate Limiting",
        value: "5 Login / 3 Recovery Attempts",
    },
    {
        icon: "bi-key-fill",
        label: "Password Policy",
        value: "8+ Chars, Upper, Lower, #, Symbol",
    },
    {
        icon: "bi-cone-striped",
        label: "Maintenance Lock",
        value: "Admin Login Only When Active",
    },
];

const AUTH_MODULES = [
    {
        id: "login",
        title: "Signing In & Session Persistence",
        shortTitle: "How to Login",
        icon: "bi-box-arrow-in-right",
        route: "/login",
        accessBadge: "ADMIN, HEAD & STAFF",
        tagline:
            "Step-by-step login workflow, reCAPTCHA verification, Remember Me storage, and automatic role routing.",
        overview:
            "All portal roles (System Administrator, Head Registrar, and Registrar Staff) sign in through the unified /login screen. After passing credential, reCAPTCHA, email verification, account status, and maintenance checks, SmartEnroll automatically routes you to your assigned dashboard.",
        sections: [
            {
                title: "Step-by-Step Login Process",
                icon: "bi-door-open-fill",
                badge: "MAX 5 ATTEMPTS",
                steps: [
                    {
                        title: "Enter Registered Email & Password",
                        detail: "Use the official email and password issued in your SmartEnroll Welcome Credentials email (or your updated password).",
                    },
                    {
                        title: "Complete Google reCAPTCHA v2",
                        detail: "Tick the 'I'm not a robot' checkbox. Failed or expired reCAPTCHA tokens return HTTP 403 and automatically reset the widget.",
                    },
                    {
                        title: "Optional: Check 'Remember me'",
                        detail: "Checked: saves your Sanctum session persistently so you remain logged in after closing the browser. Unchecked: stores your session for the current browser tab/window only.",
                    },
                    {
                        title: "Click ACCESS PORTAL",
                        detail: "SmartEnroll issues a Bearer token, updates your login_at timestamp, records a login Activity Log, and redirects you to /admin/dashboard, /head/dashboard, or /staff/dashboard.",
                    },
                ],
                callouts: [
                    {
                        type: "warning",
                        title: "Login Rate Limiting (HTTP 429)",
                        text: "To protect accounts from brute-force attacks without locking out shared school networks, failed login or reCAPTCHA attempts are rate-limited to 5 attempts per minute per email + IP combination (with a 60 requests/minute network safety limit). If throttled, wait for the countdown shown in the error toast before retrying.",
                    },
                ],
            },
            {
                title: "Understanding Login Status Banners",
                icon: "bi-bell-fill",
                table: {
                    headers: [
                        "Redirect / Toast Status",
                        "What It Means",
                        "What To Do",
                    ],
                    rows: [
                        [
                            "verified",
                            "Your email verification link succeeded and your account is active.",
                            "Proceed to log in normally.",
                        ],
                        [
                            "already_verified",
                            "Your email was already verified previously.",
                            "Proceed to log in normally.",
                        ],
                        [
                            "verified_inactive",
                            "Your email is now verified, but your account status is currently INACTIVE.",
                            "Contact your System Administrator or Head Registrar to activate your account.",
                        ],
                        [
                            "invalid / error",
                            "The verification link expired, was tampered with, or encountered an error.",
                            "Attempt to log in to get redirected to Verify Email, then click RESEND VERIFICATION LINK.",
                        ],
                        [
                            "reset_inactive",
                            "Your password was updated, but auto-login was skipped because your account is INACTIVE.",
                            "Contact your Administrator or Head Registrar to reactivate your account.",
                        ],
                        [
                            "reset_maintenance",
                            "Your password was updated, but auto-login was skipped because Maintenance Mode is active.",
                            "Wait for Maintenance Mode to finish, then log in with your new password.",
                        ],
                        [
                            "session_expired",
                            "Your token was revoked (due to logout, password/role/email update, deactivation, or maintenance).",
                            "Sign in again once your account is active and maintenance is off.",
                        ],
                    ],
                },
            },
        ],
    },
    {
        id: "verification",
        title: "Email Verification & Resending Links",
        shortTitle: "Email Verification",
        icon: "bi-envelope-check-fill",
        route: "/login",
        accessBadge: "REQUIRED BEFORE FIRST LOGIN",
        tagline:
            "How signed email verification links work, link expiration windows, and what happens when your email changes.",
        overview:
            "Every Admin, Head, and Staff account must have a verified email address before accessing the portal. If you attempt to log in with an unverified account, SmartEnroll returns HTTP 403 and automatically redirects you to /verify-email.",
        sections: [
            {
                title: "Verifying Your Account & Resending Links",
                icon: "bi-send-check-fill",
                badge: "MAX 3 RESENDS",
                steps: [
                    {
                        title: "Check Your Inbox & Spam Folder",
                        detail: "New accounts created by an Admin or Head receive a Welcome Credentials email containing a signed verification link valid for 24 hours.",
                    },
                    {
                        title: "Resend If Expired or Missing",
                        detail: "On the Verify Email page (/verify-email), click RESEND VERIFICATION LINK. Resent verification links are valid for 60 minutes (rate-limited to 3 requests per 5 minutes per email).",
                    },
                    {
                        title: "Click the Signed Verification Link",
                        detail: "Clicking the email link validates the cryptographic signature and email hash, logs a verify_email event, and redirects you straight to /login with a confirmation banner.",
                    },
                ],
                callouts: [
                    {
                        type: "info",
                        title: "Email Address Changed by Admin or Head?",
                        text: "Whenever an Administrator or Head Registrar updates your email address, SmartEnroll automatically clears your verification status, revokes active sessions, and queues a fresh verification email to your new address.",
                    },
                ],
            },
        ],
    },
    {
        id: "recovery",
        title: "Forgot Password & Password Reset",
        shortTitle: "Password Recovery",
        icon: "bi-key-fill",
        route: "/forgot-password",
        accessBadge: "STRONG PASSWORD + TOKEN REVOCATION",
        tagline:
            "Request a secure reset link, meet password complexity rules, and understand post-reset auto-login behavior.",
        overview:
            "If you forget your password or want to rotate credentials, use the Forgot Password flow. Resetting your password immediately revokes all existing login sessions across all devices for maximum security.",
        sections: [
            {
                title: "Requesting a Reset Link (/forgot-password)",
                icon: "bi-envelope-paper-fill",
                badge: "MAX 3 REQUESTS",
                steps: [
                    {
                        title: "Open Forgot Password",
                        detail: "Click 'Forgot Password?' on the Login screen, enter your registered email address, and complete the Google reCAPTCHA v2 check.",
                    },
                    {
                        title: "Click SEND RESET LINK",
                        detail: "SmartEnroll queues a Password Reset email containing a tokenized link (/password-reset/{token}?email=...) and logs a forgot_password event. Requests are rate-limited to 3 per 5 minutes per email (with a 60-second cooldown between reset links).",
                    },
                ],
            },
            {
                title: "Setting Your New Password (/password-reset)",
                icon: "bi-shield-check",
                badge: "PASSWORD POLICY",
                bullets: [
                    {
                        label: "Mandatory Complexity Rules",
                        text: "Minimum 8 characters, at least 1 uppercase letter (A–Z), 1 lowercase letter (a–z), 1 number (0–9), and 1 special symbol (e.g., !@#$%^&*).",
                    },
                    {
                        label: "Exact Confirmation Match",
                        text: "Password and Confirm Password must match identically before clicking UPDATE PASSWORD.",
                    },
                    {
                        label: "All Previous Sessions Revoked",
                        text: "Upon reset, SmartEnroll deletes ALL existing Sanctum tokens tied to your account so any compromised or old sessions are instantly invalidated.",
                    },
                    {
                        label: "Smart Auto-Login After Reset",
                        text: "If your account is Verified, Active, and NOT blocked by Maintenance Mode, you are automatically logged in and redirected to your dashboard. Otherwise, you are routed to /verify-email or /login with a clear status notice.",
                    },
                ],
            },
        ],
    },
    {
        id: "security-troubleshooting",
        title: "Account Status, Maintenance Mode & Troubleshooting",
        shortTitle: "Troubleshooting",
        icon: "bi-shield-exclamation",
        accessBadge: "SECURITY GUARDRAILS",
        tagline:
            "Resolve common login blockers including Inactive accounts, Maintenance Mode lockouts, and rate-limit cooldowns.",
        overview:
            "SmartEnroll enforces strict server-side security checks before granting portal access. Use this reference to quickly identify why an account cannot sign in.",
        sections: [
            {
                title: "Common Access Blockers & Solutions",
                icon: "bi-wrench-adjustable-circle-fill",
                table: {
                    headers: ["Issue / Error", "Root Cause", "Resolution"],
                    rows: [
                        [
                            "Invalid credentials (HTTP 401)",
                            "Email does not exist, typo in password, or Caps Lock is active.",
                            "Re-check email spelling and password, or use Forgot Password to reset.",
                        ],
                        [
                            "Account is currently inactive (HTTP 403)",
                            "An Admin or Head set your account status to INACTIVE.",
                            "Request reactivation from your System Administrator (or Head Registrar for Staff accounts).",
                        ],
                        [
                            "System is under maintenance (HTTP 503)",
                            "Maintenance Mode is currently enabled by an Administrator.",
                            "Head and Staff logins are blocked and active sessions are auto-logged out until Maintenance Mode is turned OFF. Only Administrators can sign in during maintenance.",
                        ],
                        [
                            "Too many attempts (HTTP 429)",
                            "Exceeded 5 failed login attempts/min (per email + IP), 3 forgot-password or resend-verification requests per 5 minutes (per email), or 5 password reset attempts per 5 minutes.",
                            "Wait until the cooldown timer shown in the toast expires before trying again.",
                        ],
                        [
                            "ReCAPTCHA verification failed (HTTP 403)",
                            "reCAPTCHA checkbox was skipped, expired, or blocked by network/ad-blocker.",
                            "Refresh the reCAPTCHA box, ensure internet connectivity, and resubmit.",
                        ],
                        [
                            "Invalid token or email (HTTP 400)",
                            "Password reset link has expired, was already used, or email was modified.",
                            "Go back to /forgot-password and request a fresh reset link.",
                        ],
                    ],
                },
                callouts: [
                    {
                        type: "success",
                        title: "Password Hashing Upgrade",
                        text: "SmartEnroll automatically checks password hash strength on every successful login and transparently rehashes credentials whenever server hashing parameters are upgraded.",
                    },
                ],
            },
        ],
        faqs: [
            {
                q: "I am a student—do I log in here to enroll or request documents?",
                a: "No. The /login portal is strictly for authorized school personnel (System Administrators, Head Registrars, and Registrar Staff). Students should use the Public Homepage (/) to submit freshmen enrollment applications, check enrollment status, or file document requests using their 12-digit LRN.",
            },
            {
                q: "Why did my browser automatically redirect me to my dashboard when I visited /login?",
                a: "GuestRoute detects valid active sessions (such as when 'Remember me' was checked) and automatically forwards you to your role dashboard. Use SIGN OUT in the sidebar profile dropdown to switch accounts.",
            },
        ],
    },
];

export default function AuthHelp() {
    return (
        <HelpCenterShell
            roleBadge="AUTHENTICATION & SECURITY"
            roleBadgeBg="#F96E5B"
            roleBadgeText="text-white"
            title="AUTHENTICATION & ACCOUNT ACCESS GUIDE"
            subtitle="Complete login, email verification, password recovery, and security troubleshooting reference for SmartEnroll."
            backPath="/login"
            backLabel="BACK TO LOGIN"
            quickFacts={AUTH_QUICK_FACTS}
            modules={AUTH_MODULES}
        />
    );
}
