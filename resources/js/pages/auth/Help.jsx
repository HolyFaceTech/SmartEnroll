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
        label: "Login Protection",
        value: "CAPTCHA & Abuse Rate Limiting",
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
            "All portal roles (System Administrator, Head Registrar, and Registrar Staff) sign in through the unified Login screen. After passing credential, reCAPTCHA, email verification, account status, and maintenance checks, SmartEnroll automatically routes you to your assigned dashboard.",
        sections: [
            {
                title: "Step-by-Step Login Process",
                icon: "bi-door-open-fill",
                badge: "SECURE ACCESS",
                steps: [
                    {
                        title: "Enter Registered Email & Password",
                        detail: "Use your official portal email address and the password you configured through your Welcome email setup link (or Forgot Password).",
                    },
                    {
                        title: "Complete Google reCAPTCHA Verification",
                        detail: "Tick the 'I'm not a robot' checkbox before signing in. If the check expires or fails, the widget automatically resets so you can retry.",
                    },
                    {
                        title: "Optional: Check 'Remember me'",
                        detail: "Checked: keeps your session active even after closing the browser until it expires or you sign out. Unchecked: limits your session to the current browser session only.",
                    },
                    {
                        title: "Click ACCESS PORTAL",
                        detail: "Once verified, SmartEnroll records your login in the audit log and redirects you directly to your assigned Admin, Head, or Staff dashboard.",
                    },
                ],
                callouts: [
                    {
                        type: "warning",
                        title: "Temporary Cooldown on Repeated Failed Attempts",
                        text: "To protect school accounts against automated attacks without disrupting shared campus networks, repeated failed login or verification attempts trigger a temporary cooldown. Wait for the countdown shown in the notice before trying again.",
                    },
                ],
            },
            {
                title: "Understanding Login Status Notices",
                icon: "bi-bell-fill",
                table: {
                    headers: ["Status Notice", "What It Means", "What To Do"],
                    rows: [
                        [
                            "Email Verified",
                            "Your email verification link succeeded and your account is active.",
                            "Proceed to log in normally.",
                        ],
                        [
                            "Already Verified",
                            "Your email address was already verified previously.",
                            "Proceed to log in normally.",
                        ],
                        [
                            "Verified (Account Inactive)",
                            "Your email is verified, but your account status is currently INACTIVE.",
                            "Contact your System Administrator or Head Registrar to activate your account.",
                        ],
                        [
                            "Invalid or Expired Link",
                            "The verification link expired, was already used, or could not be validated.",
                            "Attempt to log in to open the Verify Email screen, then click RESEND VERIFICATION LINK.",
                        ],
                        [
                            "Password Updated (Account Inactive)",
                            "Your password was saved, but automatic sign-in was skipped because your account is INACTIVE.",
                            "Contact your Administrator or Head Registrar to reactivate your account.",
                        ],
                        [
                            "Password Updated (Maintenance Active)",
                            "Your password was saved, but automatic sign-in was skipped because Maintenance Mode is active.",
                            "Wait for Maintenance Mode to finish, then log in with your new password.",
                        ],
                        [
                            "Session Expired",
                            "Your active session ended due to expiration, logout, password/role/email update, deactivation, or maintenance.",
                            "Sign in again once your account is active and maintenance is off.",
                        ],
                    ],
                },
            },
        ],
    },
    {
        id: "verification",
        title: "First-Time Setup & Email Verification",
        shortTitle: "Email Verification",
        icon: "bi-envelope-check-fill",
        route: "/login",
        accessBadge: "REQUIRED BEFORE FIRST LOGIN",
        tagline:
            "How secure welcome links, email verification, and email address updates work.",
        overview:
            "Every Admin, Head, and Staff account must verify their email address before accessing the portal. For your protection, SmartEnroll never sends passwords in plain text via email—new users receive secure links to verify their email and set their own password.",
        sections: [
            {
                title: "Verifying Your Account & Setting Your Password",
                icon: "bi-send-check-fill",
                badge: "SECURE LINKS",
                steps: [
                    {
                        title: "Check Your Inbox & Spam Folder",
                        detail: "New accounts created by an Admin or Head receive a Welcome email containing a time-limited Email Verification link (valid for 24 hours) and a secure Set Your Password link.",
                    },
                    {
                        title: "Verify Your Email & Set Your Password",
                        detail: "Click the verification link first to confirm your email address, then open the Set Your Password link to create your private password. If the password setup link has expired, use 'Forgot Password?' on the login screen to request a fresh one.",
                    },
                    {
                        title: "Resend Verification Link If Needed",
                        detail: "If your verification link expired or went missing, attempt to sign in to reach the Verify Email page and click RESEND VERIFICATION LINK. Resent links are valid for a limited window and protected against excessive requests.",
                    },
                ],
                callouts: [
                    {
                        type: "info",
                        title: "Email Address Changed by Admin or Head?",
                        text: "Whenever an Administrator or Head Registrar updates your email address, SmartEnroll automatically clears your verification status, signs out active sessions, and sends a fresh verification link to your new email address.",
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
        accessBadge: "STRONG PASSWORD + SESSION REVOCATION",
        tagline:
            "Request a secure reset link, meet password complexity rules, and understand post-reset sign-in behavior.",
        overview:
            "If you forget your password, need to set your initial password after an expired welcome link, or want to rotate credentials, use the Forgot Password flow. Resetting your password immediately signs out all existing sessions across all devices.",
        sections: [
            {
                title: "Requesting a Reset Link",
                icon: "bi-envelope-paper-fill",
                badge: "TIME-LIMITED LINK",
                steps: [
                    {
                        title: "Open Forgot Password",
                        detail: "Click 'Forgot Password?' on the Login screen, enter your registered email address, and complete the Google reCAPTCHA check.",
                    },
                    {
                        title: "Click SEND RESET LINK",
                        detail: "SmartEnroll sends a time-limited Password Reset link to your email address. To prevent spam and abuse, repeated reset requests are subject to a brief cooldown.",
                    },
                ],
            },
            {
                title: "Setting Your New Password",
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
                        label: "All Previous Sessions Signed Out",
                        text: "Upon reset, SmartEnroll immediately invalidates all existing active sessions tied to your account so any old or compromised logins are cut off.",
                    },
                    {
                        label: "Automatic Sign-In After Reset",
                        text: "If your account is Verified, Active, and not restricted by Maintenance Mode, you are signed in and redirected to your dashboard automatically. Otherwise, you are routed back to Verify Email or Login with a clear notice.",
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
            "Resolve common login blockers including Inactive accounts, Maintenance Mode lockouts, and cooldowns.",
        overview:
            "SmartEnroll enforces strict server-side security checks before granting portal access. Use this reference to quickly identify why an account cannot sign in.",
        sections: [
            {
                title: "Common Access Blockers & Solutions",
                icon: "bi-wrench-adjustable-circle-fill",
                table: {
                    headers: [
                        "Issue / Message",
                        "Possible Cause",
                        "Resolution",
                    ],
                    rows: [
                        [
                            "Invalid credentials",
                            "Incorrect email spelling, wrong password, password not yet set, or Caps Lock is active.",
                            "Re-check email spelling and password, or use Forgot Password to set a new password.",
                        ],
                        [
                            "Account is currently inactive",
                            "An Admin or Head set your account status to INACTIVE.",
                            "Request reactivation from your System Administrator (or Head Registrar for Staff accounts).",
                        ],
                        [
                            "System is under maintenance",
                            "Maintenance Mode is currently enabled by an Administrator.",
                            "Head and Staff logins are temporarily paused and active sessions are signed out until Maintenance Mode is turned OFF. Only Administrators can sign in during maintenance.",
                        ],
                        [
                            "Too many attempts",
                            "Repeated login, verification resend, or password recovery attempts within a short period.",
                            "Wait until the cooldown timer shown in the notice finishes before trying again.",
                        ],
                        [
                            "reCAPTCHA verification failed",
                            "Verification checkbox was skipped, expired, or blocked by a browser extension or network issue.",
                            "Refresh the reCAPTCHA box, check your connection, and resubmit.",
                        ],
                        [
                            "Invalid or expired reset link",
                            "The password reset link expired, was already used, or your account email changed.",
                            "Return to Forgot Password and request a fresh reset link.",
                        ],
                    ],
                },
            },
        ],
        faqs: [
            {
                q: "I am a student—do I log in here to enroll or request documents?",
                a: "No. The Login portal is strictly for authorized school personnel (System Administrators, Head Registrars, and Registrar Staff). Students should use the Public Homepage to submit freshmen enrollment applications, check enrollment status, or file document requests using their 12-digit LRN and Date of Birth.",
            },
            {
                q: "Why did my browser automatically open my dashboard when I visited Login?",
                a: "You still have a valid active session in this browser (for example, when 'Remember me' was checked). Use SIGN OUT in the sidebar profile dropdown to switch accounts.",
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
