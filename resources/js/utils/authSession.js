const SESSION_COOKIE_NAME = "smartenroll_browser_session";

function hasBrowserSessionCookie() {
    return document.cookie
        .split(";")
        .some((cookie) => cookie.trim().startsWith(`${SESSION_COOKIE_NAME}=`));
}

function setBrowserSessionCookie() {
    const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${SESSION_COOKIE_NAME}=1; path=/; SameSite=Lax${secureFlag}`;
}

function clearBrowserSessionCookie() {
    document.cookie = `${SESSION_COOKIE_NAME}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
}

export function getDashboardPathByRole(role) {
    if (role === "admin") return "/admin/dashboard";
    if (role === "head") return "/head/dashboard";
    if (role === "staff") return "/staff/dashboard";
    return "/login";
}

export function saveAuthSession({ token, user, remember = false }) {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    if (remember) {
        clearBrowserSessionCookie();
    } else {
        setBrowserSessionCookie();
    }

    localStorage.setItem("auth_remember", remember ? "1" : "0");
    localStorage.setItem("user", JSON.stringify(user));
    localStorage.setItem("token", token);
}

export function clearAuthSession() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("auth_remember");
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    clearBrowserSessionCookie();
}

export function getAuthSession() {
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("user");
    const remember = localStorage.getItem("auth_remember");

    if (!token || !userStr) {
        return null;
    }

    if (remember === "0" && !hasBrowserSessionCookie()) {
        clearAuthSession();
        return null;
    }

    try {
        const user = JSON.parse(userStr);
        if (!user || !user.role) {
            clearAuthSession();
            return null;
        }

        return { token, user, remember: remember === "1" };
    } catch {
        clearAuthSession();
        return null;
    }
}
