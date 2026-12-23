import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FaUser, FaLock } from "react-icons/fa";
import { currentConfig } from "../config/factoryConfig";
import { useEmployeeAccess } from "../hooks/useEmployeeAccess";
import { getBrowserFingerprint } from "../utils/fingerprint";
import { buildApiCandidates, fetchWithFallback, formatAttemptsLog } from "../utils/authFetch";
import LanguageSwitcher from "../components/LanguageSwitcher";
import backgroundWithOutLogo from "../assets/images/backgroundWithOutLogo.png";


import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

function getInitialLoginError() {
    if (typeof window === 'undefined') return "";
    const query = new URLSearchParams(window.location.search);
    const storedReason = sessionStorage.getItem("loginErrorReason");
    const reason = query.get('reason') || (window.location.hash.includes('reason=') ? window.location.hash.split('reason=')[1] : (storedReason || ""));

    if (reason === 'kicked' || reason === 'concurrent_login') {
        return "Tài khoản của bạn vừa đăng nhập ở một thiết bị khác. Bạn đã bị đăng xuất để bảo mật.";
    }
    if (reason === 'refresh_token_expired' || reason === 'expired') {
        return "Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.";
    }
    return "";
}

export default function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const { t, i18n } = useTranslation("common");
    const { checkAccess } = useEmployeeAccess();

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [rememberMe, setRememberMe] = useState(true); // Mặc định bật Remember Me (7 ngày)
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(getInitialLoginError);
    const [errorDetail, setErrorDetail] = useState("");
    const [copiedLog, setCopiedLog] = useState(false);
    const [fingerprint, setFingerprint] = useState("");
    const copyTimerRef = useRef(null);

    // Lấy vân tay trình duyệt & xóa mã lý do đã đọc trong sessionStorage
    useEffect(() => {
        getBrowserFingerprint().then(uid => setFingerprint(uid));

        if (sessionStorage.getItem("loginErrorReason")) {
            sessionStorage.removeItem("loginErrorReason");
        }

        return () => {
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, []);

    // Extract login logic to a separate function
    const handleLogin = async (loginUser, loginPass) => {
        setError("");
        setErrorDetail("");
        setCopiedLog(false);

        // Validation
        if (!loginUser.trim()) {
            setError(t("login.errors.usernameRequired"));
            return;
        }
        if (!loginPass.trim()) {
            setError(t("login.errors.passwordRequired"));
            return;
        }

        setLoading(true);

        const loginCandidates = buildApiCandidates(currentConfig.loginPath);

        try {
            console.info("[Login] Starting login flow", {
                username: loginUser.trim(),
                factoryId: currentConfig.factoryId,
                pageUrl: window.location.href,
                candidates: loginCandidates.map(c => c.url),
            });

            const { response, usedUrl, durationMs, usedFallback, attempts } = await fetchWithFallback(
                loginCandidates,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        username: loginUser.trim(),
                        password: loginPass.trim(),
                    }),
                },
                { stepName: "LOGIN_API", timeoutMs: 12000 }
            );

            const contentType = response.headers.get("content-type") || "unknown";
            const text = await response.text();
            const trimmed = text.trim();
            const priorAttemptsSection =
                attempts.length > 0
                    ? `\n\n--- Các lần thử trước đó đã thất bại ---\n${formatAttemptsLog("LOGIN_API_PRIOR", attempts)}`
                    : "";

            // Kiểm tra trạng thái từ chối dạng chuỗi thuần trước (tương thích cả VG 200 & CH 400/401)
            if (trimmed === "wrong") {
                console.warn("[Login] Invalid credentials (server returned 'wrong')", {
                    url: usedUrl,
                    status: response.status,
                    username: loginUser.trim(),
                });
                throw new Error(t("login.errors.invalidCredentials"));
            }

            if (trimmed === "disable") {
                console.warn("[Login] User account is disabled (server returned 'disable')", {
                    url: usedUrl,
                    status: response.status,
                    username: loginUser.trim(),
                });
                throw new Error("Tài khoản đã bị vô hiệu hóa (disable). Vui lòng liên hệ quản trị viên.");
            }

            if (!response.ok) {
                let serverMsg = "";
                try {
                    const parsedErr = JSON.parse(trimmed);
                    serverMsg = parsedErr?.message || parsedErr?.error || "";
                } catch {
                    serverMsg = "";
                }

                if (serverMsg.toLowerCase() === "wrong") {
                    throw new Error(t("login.errors.invalidCredentials"));
                }
                if (serverMsg.toLowerCase() === "disable") {
                    throw new Error("Tài khoản đã bị vô hiệu hóa (disable). Vui lòng liên hệ quản trị viên.");
                }

                const httpDetails = [
                    `Step: LOGIN_API (HTTP Error)`,
                    `URL: ${usedUrl}${usedFallback ? " (fallback)" : ""}`,
                    `Status: HTTP ${response.status} ${response.statusText}`,
                    `Content-Type: ${contentType}`,
                    `Duration: ${durationMs}ms`,
                    `Page: ${window.location.href}`,
                    `Body snippet: ${trimmed.slice(0, 400) || "(empty)"}`,
                ].join("\n") + priorAttemptsSection;
                console.error("[Login] HTTP error response:\n" + httpDetails);
                const httpErr = new Error(
                    serverMsg || `Lỗi máy chủ đăng nhập (HTTP ${response.status} ${response.statusText})`
                );
                httpErr.detailsText = httpDetails;
                throw httpErr;
            }

            let data;
            try {
                if (!trimmed.startsWith('{')) {
                    throw new Error("Non-JSON object response");
                }
                data = JSON.parse(trimmed);
                if (!data || typeof data !== 'object' || Array.isArray(data)) {
                    throw new Error("Unexpected JSON payload structure");
                }
            } catch (parseErr) {
                const parseDetails = [
                    `Step: LOGIN_API (Invalid JSON)`,
                    `URL: ${usedUrl}${usedFallback ? " (fallback)" : ""}`,
                    `Status: HTTP ${response.status} ${response.statusText}`,
                    `Content-Type: ${contentType}`,
                    `Duration: ${durationMs}ms`,
                    `ParseError: ${parseErr.message}`,
                    `Body snippet: ${trimmed.slice(0, 400) || "(empty)"}`,
                ].join("\n") + priorAttemptsSection;
                console.error("[Login] Response was not valid JSON:\n" + parseDetails);
                const invalidErr = new Error(
                    `Phản hồi đăng nhập không hợp lệ từ máy chủ (HTTP ${response.status})`
                );
                invalidErr.detailsText = parseDetails;
                throw invalidErr;
            }

            // Extract user data from API response
            const userData = {
                name: data.name || loginUser,
                empno: data.empno || data.username,
                username: data.username || loginUser,
                token: data.session_token || "authenticated",
                is_manager: data.is_manager || 0,
                // Initial value from login response (might be overridden by checkAccess)
                role: data.role || (data.isDeptManager ? 'admin' : 'user'),
            };

            // Check employee access BEFORE storing session
            // Gửi kèm fingerprint_hash để server nhận diện phần cứng
            const accessResult = await checkAccess(userData.empno, fingerprint);

            // Update user data with latest manager status and tokens
            if (accessResult && accessResult.allow) {
                userData.role = accessResult.role || 'user';
                userData.locations = accessResult.locations || [];
                userData.token = accessResult.session_token || userData.token;
                userData.refreshToken = accessResult.refresh_token; // Lưu mã refresh (7 ngày)
                userData.fingerprint = fingerprint;
            }

            if (!accessResult.allow) {
                // Handle concurrent login blocking
                if (accessResult.reason === 'concurrent_login') {
                    const ip = accessResult.detected_ip || '127.0.0.1';
                    setError(`Tài khoản đang đăng nhập tại IP: ${ip}.\nVui lòng đăng xuất ở thiết bị khác và thử lại.`);
                    return;
                }

                // CRITICAL: Do NOT store session for unauthorized users
                // Clear any existing session
                localStorage.removeItem("authToken");
                localStorage.removeItem("userData");
                sessionStorage.removeItem("authToken");
                sessionStorage.removeItem("userData");

                // Pass userData but mark as unauthorized (for other denial reasons)
                login(userData, false);
                return;
            }

            // Only store session if user has access
            if (rememberMe) {
                localStorage.setItem("authToken", userData.token);
                localStorage.setItem("userData", JSON.stringify(userData));
            } else {
                sessionStorage.setItem("authToken", userData.token);
                sessionStorage.setItem("userData", JSON.stringify(userData));
            }

            login(userData, true);
            const from = location.state?.from?.pathname || (userData.role === 'area_manager' ? '/manage' : '/home');
            navigate(from, { replace: true });
        } catch (err) {
            console.error("[Login] Login flow failed:", {
                name: err?.name,
                message: err?.message,
                stepName: err?.stepName || "LOGIN",
                isNetworkError: Boolean(err?.isNetworkError),
                attempts: err?.attempts || null,
                detailsText: err?.detailsText || null,
                pageUrl: window.location.href,
                factoryId: currentConfig.factoryId,
                apiBase: currentConfig.apiBase,
                online: navigator.onLine,
            });
            setError(err?.message || t("login.errors.networkError"));
            if (err?.detailsText) {
                setErrorDetail(err.detailsText);
            }
        } finally {
            setLoading(false);
        }
    };

    const markCopied = () => {
        setCopiedLog(true);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedLog(false), 2000);
    };

    const handleCopyErrorDetail = async () => {
        if (!errorDetail) return;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(errorDetail);
                markCopied();
                return;
            }
            throw new Error("Clipboard API unavailable");
        } catch {
            // Clipboard API có thể bị hạn chế trên HTTP nội bộ -> fallback off-screen textarea
            const ta = document.createElement("textarea");
            ta.value = errorDetail;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            ta.style.left = "-9999px";
            document.body.appendChild(ta);
            ta.select();
            try {
                if (document.execCommand("copy")) {
                    markCopied();
                }
            } catch {
                // Ignore copy failure on restricted browser
            } finally {
                document.body.removeChild(ta);
            }
        }
    };

    // Auto-login logic removed as requested to prevent persistent session issues after logout.
    // The vue-session-key check caused immediate re-login upon component mount.

    const handleSubmit = async (e) => {
        e.preventDefault();
        await handleLogin(username, password);
    };

    return (
        <div className="relative w-screen min-h-screen flex items-center justify-center overflow-y-auto py-4">
            {/* Language Switcher on Login */}
            <div className="absolute top-4 right-6 z-20">
                <LanguageSwitcher onChangeLanguage={(lng) => i18n.changeLanguage(lng)} />
            </div>

            {/* Background image */}
            <div
                className="absolute inset-0 overflow-hidden"
                style={{
                    backgroundImage: `url(${backgroundWithOutLogo})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat'
                }}
            >
                <div className="absolute inset-0 bg-white/30" />
            </div>

            {/* Login Card */}
            <div className="relative w-full max-w-md mx-4 p-8 bg-white rounded-3xl shadow-xl border border-slate-200">
                {/* Logo/Title */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white mb-4 shadow-lg overflow-hidden ">
                        <img src={(import.meta.env.BASE_URL + (import.meta.env.VITE_APP_LOGO || 'logo_ch.png')).replace(/\/\//g, '/')} alt="Logo" className="w-12 h-12 object-contain" />
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 mb-2">{t("login.title")}</h1>
                    <p className="text-sm text-slate-500">{t("login.subtitle")}</p>
                </div>

                {/* Error Message */}
                {error && (
                    <div className="mb-6 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                        <div className="text-center whitespace-pre-line font-medium">{error}</div>
                        {errorDetail && (
                            <details className="mt-2.5 text-left border-t border-red-200 pt-2">
                                <summary className="cursor-pointer text-xs font-semibold text-red-800 hover:underline select-none">
                                    Xem chi tiết lỗi kỹ thuật (Debug Log)
                                </summary>
                                <div className="mt-2 flex justify-end">
                                    <button
                                        type="button"
                                        onClick={handleCopyErrorDetail}
                                        className="px-2 py-1 text-[11px] font-medium rounded bg-red-100 hover:bg-red-200 text-red-800 transition-colors"
                                    >
                                        {copiedLog ? "Đã copy log!" : "Copy log"}
                                    </button>
                                </div>
                                <pre className="mt-1.5 p-2 bg-white/80 border border-red-200 rounded text-[11px] leading-relaxed text-slate-700 font-mono whitespace-pre-wrap break-all max-h-40 overflow-y-auto">
                                    {errorDetail}
                                </pre>
                            </details>
                        )}
                    </div>
                )}

                {/* Login Form */}
                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Username */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                            {t("login.username")}
                        </label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <FaUser className="h-4 w-4 text-slate-400" />
                            </div>
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder={t("login.usernamePlaceholder")}
                                className="block w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-shadow"
                                disabled={loading}
                            />
                        </div>
                    </div>

                    {/* Password */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                            {t("login.password")}
                        </label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <FaLock className="h-4 w-4 text-slate-400" />
                            </div>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder={t("login.passwordPlaceholder")}
                                className="block w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-shadow"
                                disabled={loading}
                            />
                        </div>
                    </div>

                    {/* Remember Me */}
                    <div className="flex items-center">
                        <input
                            id="rememberMe"
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            className="h-4 w-4 text-slate-900 accent-slate-900 focus:ring-slate-900 border-slate-300 rounded cursor-pointer"
                            disabled={loading}
                        />
                        <label htmlFor="rememberMe" className="ml-2 block text-sm text-slate-700 cursor-pointer">
                            {t("login.rememberMe")}
                        </label>
                    </div>

                    {/* Login Button */}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transform hover:scale-[1.02] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                    >
                        {loading ? t("login.loggingIn") : t("login.loginButton")}
                    </button>
                </form>

                {/* Footer */}
                <div className="mt-6 text-center text-xs text-slate-500">
                    {t("login.footer")}
                </div>
            </div>
        </div>
    );
}
