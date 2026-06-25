import React, { createContext, useContext, useState, useEffect } from 'react';
import { currentConfig } from '../config/factoryConfig';
import { getBrowserFingerprint } from '../utils/fingerprint';
import { useEmployeeAccess } from '../hooks/useEmployeeAccess';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isCheckingAuth, setIsCheckingAuth] = useState(true);
    const [userData, setUserData] = useState(null);
    const [hasAccess, setHasAccess] = useState(true);
    const [fingerprint, setFingerprint] = useState("");

    const { checkAccess, refreshAccess } = useEmployeeAccess();

    // Khởi tạo ứng dụng: Lấy vân tay & Auto-login
    useEffect(() => {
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

    // Heartbeat: Giữ session sống (15s)
    useEffect(() => {
        if (!isAuthenticated || !userData?.empno) return;

        const heartbeatInterval = setInterval(() => {
            if (!userData?.empno || !userData?.token || !fingerprint) return;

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
            .then(data => {
                // Theo yêu cầu: Tạm thời tắt logic tự động kick ra khi có session_mismatch (đăng nhập nhiều nơi)
                /*
                if (data.status === 'ignored' && data.reason === 'session_mismatch') {
                    const storedUser = localStorage.getItem("userData") || sessionStorage.getItem("userData");
                    if (storedUser) {
                        const user = JSON.parse(storedUser);
                        refreshAccess(user.empno, user.refreshToken, fingerprint).then(result => {
                            if (result.allow) {
                                const updatedUser = { ...user, token: result.session_token };
                                setUserData(updatedUser);
                                localStorage.setItem("userData", JSON.stringify(updatedUser));
                            } else {
                                handleLogout(false, 'kicked');
                            }
                        }).catch(() => handleLogout(false, 'kicked'));
                    } else {
                        handleLogout(false, 'kicked');
                    }
                }
                */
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
        if (notifyServer && userData?.empno) {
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
        localStorage.removeItem("userData");
        sessionStorage.removeItem("userData");
        setUserData(null);
        setIsAuthenticated(false);
        setHasAccess(true);

        if (reason) {
            sessionStorage.setItem("loginErrorReason", reason);
            window.location.href = `${import.meta.env.BASE_URL}login?reason=${reason}`;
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
