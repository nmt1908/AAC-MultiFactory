import React, { createContext, useContext, useState, useEffect } from 'react';
import { currentConfig } from '../config/factoryConfig';
import { getBrowserFingerprint } from '../utils/fingerprint';
import { useEmployeeAccess } from '../hooks/useEmployeeAccess';
import { buildSsoLogoutUrl, OAUTH_CLIENT_ID } from '../lib/sso';

const AuthContext = createContext(null);
const AUTH_ENABLED = currentConfig.authEnabled !== false;
const GUEST_USER = {
    name: currentConfig.name || 'Guest',
    empno: '',
    username: currentConfig.factoryId || 'guest',
    token: 'guest',
    is_manager: 1,
    role: 'admin',
};

export const AuthProvider = ({ children }) => {
    const [isAuthenticated, setIsAuthenticated] = useState(!AUTH_ENABLED);
    const [isCheckingAuth, setIsCheckingAuth] = useState(AUTH_ENABLED);
    const [userData, setUserData] = useState(AUTH_ENABLED ? null : GUEST_USER);
    const [hasAccess, setHasAccess] = useState(true);
    const [fingerprint, setFingerprint] = useState("");

    const { refreshAccess } = useEmployeeAccess();

    // Khởi tạo ứng dụng: Lấy vân tay & Auto-login (chỉ chạy khi bật đăng nhập)
    useEffect(() => {
        if (!AUTH_ENABLED) return;

        const initAuth = async () => {
            try {
                const uid = await getBrowserFingerprint();
                setFingerprint(uid);

                const storedUser = localStorage.getItem("userData") || sessionStorage.getItem("userData");
                if (storedUser) {
                    const user = JSON.parse(storedUser);
                    if (user.refreshToken && user.empno) {
                        const result = await refreshAccess(user.empno, user.refreshToken, uid);
                        if (result.allow) {
                            const updatedUser = { ...user, token: result.session_token, fingerprint: uid, role: result.role || user.role };
                            setUserData(updatedUser);
                            localStorage.setItem("userData", JSON.stringify(updatedUser));
                            setIsAuthenticated(true);
                        } else {
                            if (['expired', 'invalid_refresh_token', 'refresh_token_expired'].includes(result.reason)) {
                                handleLogout(false);
                            }
                        }
                    } else if (user.authProvider === 'sso' && user.empno) {
                        setUserData(user);
                        setIsAuthenticated(true);
                    }
                }
            } catch (error) {
                console.error("Auth init error:", error);
            } finally {
                setIsCheckingAuth(false);
            }
        };
        initAuth();
    }, []);

    // Heartbeat: Giữ session sống (15s) - chỉ chạy khi bật đăng nhập và có apiBase
    useEffect(() => {
        if (!AUTH_ENABLED || !currentConfig.apiBase || !isAuthenticated || !userData?.empno) return;

        const heartbeatInterval = setInterval(() => {
            if (!userData?.empno || !userData?.token || !fingerprint || !currentConfig.apiBase) return;

            fetch(`${currentConfig.apiBase}/heartbeat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    empno: userData.empno,
                    session_token: userData.token,
                    fingerprint_hash: fingerprint
                })
            })
            .then(res => res.json())
            .then(() => {
                // Theo yêu cầu: Tạm thời tắt logic tự động kick ra khi có session_mismatch (đăng nhập nhiều nơi)
            })
            .catch(err => console.error("Heartbeat failed", err));
        }, 15 * 1000);

        return () => clearInterval(heartbeatInterval);
    }, [isAuthenticated, userData, fingerprint]);

    const handleLoginSuccess = (user, accessGranted = true) => {
        setUserData(user);
        setIsAuthenticated(true);
        setHasAccess(accessGranted);
    };

    const handleLogout = async (notifyServer = true, reason = '') => {
        if (!AUTH_ENABLED) return;
        const currentAuthProvider = userData?.authProvider;
        const currentIdToken = userData?.idToken;
        if (notifyServer && userData?.empno && currentConfig.apiBase) {
            try {
                await fetch(`${currentConfig.apiBase}/logout`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ empno: userData.empno })
                });
            } catch (e) {
                console.error("Logout API failed", e);
            }
        }
        localStorage.removeItem("authToken");
        localStorage.removeItem("userData");
        sessionStorage.removeItem("authToken");
        sessionStorage.removeItem("userData");
        setUserData(null);
        setIsAuthenticated(false);
        setHasAccess(true);

        if (reason) {
            sessionStorage.setItem("loginErrorReason", reason);
            window.location.href = `${import.meta.env.BASE_URL}login?reason=${reason}`;
            return;
        }

        if (notifyServer && currentAuthProvider === 'sso' && OAUTH_CLIENT_ID) {
            window.location.href = buildSsoLogoutUrl(currentIdToken);
        }
    };

    return (
        <AuthContext.Provider value={{
            isAuthenticated,
            isCheckingAuth,
            userData,
            hasAccess,
            fingerprint,
            login: handleLoginSuccess,
            logout: handleLogout
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
