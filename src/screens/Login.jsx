// src/screens/Login.jsx
import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { FaSignInAlt, FaExclamationCircle, FaSpinner } from "react-icons/fa";
import { currentConfig } from "../config/factoryConfig";
import { OAUTH_CLIENT_ID, startSsoLogin } from "../lib/sso";
import LanguageSwitcher from "../components/LanguageSwitcher";
import backgroundWithOutLogo from "../assets/images/backgroundWithOutLogo.png";

const COPY = {
  zh: {
    subtitle: "AI CCTV 監控系統 · 企業單一登入",
    title: "登入系統",
    desc: "請使用公司 SSO 帳號登入以存取 AI CCTV 監控與管理系統。",
    ssoBtn: "使用 SSO 登入",
    redirecting: "正在跳轉至登入頁面...",
    note: "採用 OAuth 2.1 / OIDC (PKCE) 安全驗證 · 10.17.1.180 Keycloak",
  },
  en: {
    subtitle: "AI CCTV Monitoring · Single Sign-On",
    title: "Sign in",
    desc: "Use your corporate SSO account to access AI CCTV monitoring and management.",
    ssoBtn: "Sign in with SSO",
    redirecting: "Redirecting to sign-in...",
    note: "Secured with OAuth 2.1 / OIDC (PKCE) · 10.17.1.180 Keycloak",
  },
  vi: {
    subtitle: "Hệ thống giám sát AI CCTV · Đăng nhập một lần",
    title: "Đăng nhập hệ thống",
    desc: "Sử dụng tài khoản SSO công ty để truy cập hệ thống giám sát và quản lý AI CCTV.",
    ssoBtn: "Đăng nhập bằng SSO",
    redirecting: "Đang chuyển hướng đăng nhập...",
    note: "Bảo mật bằng OAuth 2.1 / OIDC (PKCE) · 10.17.1.180 Keycloak",
  },
  km: {
    subtitle: "ប្រព័ន្ធតាមដាន AI CCTV · SSO",
    title: "ចូលប្រើប្រព័ន្ធ",
    desc: "សូមប្រើគណនី SSO របស់ក្រុមហ៊ុនដើម្បីចូលប្រើប្រព័ន្ធ AI CCTV។",
    ssoBtn: "ចូលដោយ SSO",
    redirecting: "កំពុងបញ្ជូនបន្ត...",
    note: "OAuth 2.1 / OIDC (PKCE) · 10.17.1.180 Keycloak",
  },
};

function getInitialLoginError(search) {
  if (typeof window === "undefined") return "";
  const query = new URLSearchParams(search || window.location.search);
  const errorParam = query.get("error");
  if (errorParam) return errorParam;

  const storedReason = sessionStorage.getItem("loginErrorReason");
  const reason =
    query.get("reason") ||
    (window.location.hash.includes("reason=")
      ? window.location.hash.split("reason=")[1]
      : storedReason || "");

  if (reason === "kicked" || reason === "concurrent_login") {
    return "Tài khoản của bạn vừa đăng nhập ở một thiết bị khác. Bạn đã bị đăng xuất để bảo mật.";
  }
  if (reason === "refresh_token_expired" || reason === "expired") {
    return "Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.";
  }
  return "";
}

export default function Login() {
  const location = useLocation();
  const { i18n } = useTranslation("common");
  const [error, setError] = useState(() => getInitialLoginError(location.search));
  const [isRedirecting, setIsRedirecting] = useState(false);
  const autoRedirectedRef = useRef(false);

  const langCode = (i18n.language || "vi").slice(0, 2);
  const c = COPY[langCode] || COPY.en;

  useEffect(() => {
    const initialErr = getInitialLoginError(location.search);
    if (initialErr) {
      setError(initialErr);
      if (sessionStorage.getItem("loginErrorReason")) {
        sessionStorage.removeItem("loginErrorReason");
      }
      return;
    }

    if (autoRedirectedRef.current || !OAUTH_CLIENT_ID) return;
    autoRedirectedRef.current = true;
    setIsRedirecting(true);

    const returnTo = location.state?.from?.pathname || "/home";
    startSsoLogin({ returnTo, uiLocales: langCode }).catch((err) => {
      console.error("[Login] Auto SSO redirect failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Không thể khởi tạo đăng nhập SSO."
      );
      setIsRedirecting(false);
    });
  }, [langCode, location.search, location.state]);

  const handleSsoLogin = async () => {
    setError("");
    setIsRedirecting(true);
    try {
      const returnTo = location.state?.from?.pathname || "/home";
      await startSsoLogin({
        returnTo,
        uiLocales: langCode,
      });
    } catch (err) {
      console.error("[Login] SSO redirect failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Không thể khởi tạo đăng nhập SSO."
      );
      setIsRedirecting(false);
    }
  };

  return (
    <div className="relative w-screen min-h-screen flex items-center justify-center overflow-y-auto py-4">
      {/* Language Switcher */}
      <div className="absolute top-4 right-6 z-20">
        <LanguageSwitcher onChangeLanguage={(lng) => i18n.changeLanguage(lng)} />
      </div>

      {/* Background image */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          backgroundImage: `url(${backgroundWithOutLogo})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      >
        <div className="absolute inset-0 bg-white/30" />
      </div>

      {/* Login Card */}
      <div className="relative w-full max-w-md mx-4 p-8 bg-white rounded-3xl shadow-xl border border-slate-200">
        {/* Brand / Logo */}
        <div className="text-center mb-6">
          {currentConfig.factoryId === "sgc" ? (
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 shadow-lg overflow-hidden">
              <img
                src={(
                  import.meta.env.BASE_URL +
                  (import.meta.env.VITE_APP_LOGO || "logo_sgc.png")
                ).replace(/\/\//g, "/")}
                alt="Logo"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white mb-4 shadow-lg overflow-hidden">
              <img
                src={(
                  import.meta.env.BASE_URL +
                  (import.meta.env.VITE_APP_LOGO || "logo_ch.png")
                ).replace(/\/\//g, "/")}
                alt="Logo"
                className="w-12 h-12 object-contain"
              />
            </div>
          )}
          <h1 className="text-2xl font-bold text-slate-900 mb-1.5">{c.title}</h1>
          <p className="text-xs font-medium text-slate-500">{c.subtitle}</p>
        </div>

        {/* Description */}
        <p className="text-sm text-slate-600 text-center leading-relaxed mb-6">
          {c.desc}
        </p>

        {/* Error Message */}
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700"
          >
            <FaExclamationCircle className="mt-0.5 h-4 w-4 flex-none" />
            <span className="break-words">{error}</span>
          </div>
        )}

        {/* SSO Button */}
        <button
          type="button"
          disabled={isRedirecting}
          onClick={handleSsoLogin}
          className="w-full flex items-center justify-center gap-2.5 py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isRedirecting ? (
            <FaSpinner className="h-4 w-4 animate-spin" />
          ) : (
            <FaSignInAlt className="h-4 w-4" />
          )}
          <span>{isRedirecting ? c.redirecting : c.ssoBtn}</span>
        </button>

        {/* Footer note */}
        <div className="mt-6 text-center text-[11px] text-slate-500">
          {c.note}
        </div>
      </div>
    </div>
  );
}
