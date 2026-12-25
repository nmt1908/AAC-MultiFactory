// src/screens/AuthCallback.jsx
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../contexts/AuthContext";
import { useEmployeeAccess } from "../hooks/useEmployeeAccess";
import { getBrowserFingerprint } from "../utils/fingerprint";
import {
  buildSsoUser,
  clearSsoTransaction,
  exchangeCodeForTokens,
  fetchUserInfo,
  readSsoTransaction,
  sanitizeReturnTo,
} from "../lib/sso";

export default function AuthCallback() {
  const navigate = useNavigate();
  const { i18n } = useTranslation("common");
  const { login } = useAuth();
  const { checkAccess } = useEmployeeAccess();
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const runCallback = async () => {
      const params = new URLSearchParams(window.location.search);
      const errorParam = params.get("error");
      if (errorParam) {
        const desc = params.get("error_description") || errorParam;
        clearSsoTransaction();
        navigate(`/login?error=${encodeURIComponent(desc)}`, { replace: true });
        return;
      }

      const code = params.get("code");
      const state = params.get("state");
      const tx = readSsoTransaction();
      clearSsoTransaction();

      if (!code || !state || !tx || tx.state !== state) {
        navigate(
          `/login?error=${encodeURIComponent("Invalid or expired OAuth state")}`,
          { replace: true }
        );
        return;
      }

      try {
        const tokens = await exchangeCodeForTokens(
          code,
          tx.codeVerifier,
          tx.redirectUri
        );

        const userInfo = await fetchUserInfo(tokens.access_token);
        const ssoUser = buildSsoUser(
          userInfo,
          tokens.id_token,
          tokens.access_token
        );

        const empno =
          ssoUser.adAccount ||
          ssoUser.preferredUsername ||
          ssoUser.employeeId ||
          ssoUser.sub;

        const userData = {
          empno,
          adAccount: ssoUser.adAccount,
          employeeId: ssoUser.employeeId,
          name: ssoUser.name,
          username: ssoUser.preferredUsername,
          email: ssoUser.email,
          dept: ssoUser.dept,
          position: ssoUser.position,
          site: ssoUser.site,
          authProvider: "sso",
          idToken: tokens.id_token,
          token: tokens.access_token || "authenticated",
          is_manager: 0,
          role: "user",
        };

        const fingerprint = await getBrowserFingerprint();
        userData.fingerprint = fingerprint;

        try {
          const accessResult = await checkAccess(userData.empno, fingerprint, tokens.access_token);
          if (accessResult && accessResult.allow) {
            userData.role = accessResult.role || userData.role;
            userData.locations = accessResult.locations || [];
            userData.cameraPermissions = accessResult.camera_permissions || {};
            userData.token = accessResult.session_token || userData.token;
            userData.refreshToken = accessResult.refresh_token;
          } else {
            userData.cameraPermissions = {};
            console.warn(
              "[SSO Callback] Employee whitelist did not return allow=true, proceeding with default SSO user role:",
              { empno: userData.empno, reason: accessResult?.reason }
            );
          }
        } catch (accessErr) {
          userData.cameraPermissions = {};
          console.warn(
            "[SSO Callback] checkEmployeeStatus failed, proceeding with default SSO user role:",
            accessErr
          );
        }

        localStorage.setItem("authToken", userData.token);
        localStorage.setItem("userData", JSON.stringify(userData));

        login(userData, true);
        const fallbackTarget =
          userData.role === "area_manager" ? "/manage" : "/home";
        const target = tx.returnTo
          ? sanitizeReturnTo(tx.returnTo)
          : fallbackTarget;
        navigate(target, { replace: true });
      } catch (err) {
        console.error("[SSO Callback] Failed:", err);
        const msg = err instanceof Error ? err.message : "OAuth callback failed";
        navigate(`/login?error=${encodeURIComponent(msg)}`, { replace: true });
      }
    };

    runCallback();
  }, [checkAccess, login, navigate]);

  const lang = (i18n.language || "vi").slice(0, 2);
  const message =
    lang === "zh"
      ? "正在完成 SSO 登入..."
      : lang === "en"
        ? "Completing SSO sign-in..."
        : lang === "km"
          ? "កំពុងបញ្ចប់ការចូល SSO..."
          : "Đang hoàn tất đăng nhập SSO...";

  return (
    <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-slate-50 px-4">
      <div className="flex items-center gap-3 rounded-2xl bg-white px-6 py-5 shadow-md border border-slate-200">
        <div className="h-5 w-5 rounded-full border-2 border-slate-300 border-t-slate-900 animate-spin" />
        <span className="text-sm font-medium text-slate-700">{message}</span>
      </div>
    </div>
  );
}
