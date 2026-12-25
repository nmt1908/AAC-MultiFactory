// src/hooks/useEmployeeAccess.js
import { useState } from 'react';
import { buildApiCandidates, fetchWithFallback, formatAttemptsLog } from '../utils/authFetch';

export function useEmployeeAccess() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    /**
     * Check if employee has access to the app
     * @param {string} empno
     * @param {string} fingerprintHash - Mã định danh phần cứng
     */
    const checkAccess = async (empno, fingerprintHash, accessToken = null) => {
        if (!empno) return { allow: false, role: 'user' };

        setLoading(true);
        setError(null);

        try {
            return await checkSingleEmpno(empno, fingerprintHash, accessToken);
        } catch (err) {
            console.error('[Access] Employee access check failed:', {
                empno,
                message: err?.message,
                stepName: err?.stepName || 'CHECK_EMPLOYEE_STATUS',
                attempts: err?.attempts || null,
                detailsText: err?.detailsText || null,
            });
            setError(err.message);
            // Fail-closed: ném lỗi lên Login.jsx để chặn bypass quyền & hiển thị Debug Log đầy đủ
            throw err;
        } finally {
            setLoading(false);
        }
    };

    /**
     * 2. Làm mới Access bằng Refresh Token
     */
    const refreshAccess = async (empno, refreshToken, fingerprintHash) => {
        setLoading(true);
        setError(null);
        try {
            const { response, usedUrl } = await fetchWithFallback(
                buildApiCandidates('/api/cctv/refreshToken'),
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        empno,
                        refresh_token: refreshToken,
                        fingerprint_hash: fingerprintHash
                    }),
                },
                { stepName: 'REFRESH_TOKEN', timeoutMs: 10000 }
            );

            // Nếu Server báo hết hạn/sai (401, 403)
            if (response.status === 401 || response.status === 403) {
                const data = await response.json().catch(() => ({}));
                setLoading(false);
                return { allow: false, reason: data.reason || 'expired' };
            }

            // Nếu lỗi khác (500, 404...)
            if (!response.ok) {
                console.error(`[Access] refreshToken HTTP ${response.status} from ${usedUrl}`);
                setLoading(false);
                return { allow: false, reason: 'api_error' };
            }

            let data;
            try {
                data = await response.json();
            } catch (parseErr) {
                console.error(`[Access] refreshToken invalid JSON from ${usedUrl}:`, parseErr);
                setLoading(false);
                return { allow: false, reason: 'api_error' };
            }

            setLoading(false);
            return { allow: true, ...data };
        } catch (err) {
            console.error('[Access] Refresh token failed:', {
                empno,
                message: err?.message,
                attempts: err?.attempts || null,
                detailsText: err?.detailsText || null,
            });
            setLoading(false);
            return { allow: false, reason: 'network_error' };
        }
    };

    /**
     * Check single empno against API
     */
    const checkSingleEmpno = async (empno, fingerprintHash, accessToken = null) => {
        const headers = {
            'Content-Type': 'application/json',
        };
        if (accessToken) {
            headers['Authorization'] = `Bearer ${accessToken}`;
        }
        const { response, usedUrl, durationMs, usedFallback, attempts } = await fetchWithFallback(
            buildApiCandidates('/api/cctv/checkEmployeeStatus'),
            {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    empno,
                    fingerprint_hash: fingerprintHash
                }),
            },
            { stepName: 'CHECK_EMPLOYEE_STATUS', timeoutMs: 10000 }
        );

        const contentType = response.headers.get('content-type') || 'unknown';
        const rawText = await response.text();
        const trimmed = rawText.trim();
        const priorAttemptsSection =
            attempts.length > 0
                ? `\n\n--- Các lần thử trước đó đã thất bại ---\n${formatAttemptsLog('CHECK_EMPLOYEE_STATUS_PRIOR', attempts)}`
                : '';

        if (!response.ok) {
            const httpDetails = [
                `Step: CHECK_EMPLOYEE_STATUS (HTTP Error)`,
                `URL: ${usedUrl}${usedFallback ? ' (fallback)' : ''}`,
                `Empno: ${empno}`,
                `Status: HTTP ${response.status} ${response.statusText}`,
                `Content-Type: ${contentType}`,
                `Duration: ${durationMs}ms`,
                `Body snippet: ${trimmed.slice(0, 400) || '(empty)'}`,
            ].join('\n') + priorAttemptsSection;
            const httpErr = new Error(`Lỗi kiểm tra quyền truy cập (HTTP ${response.status})`);
            httpErr.stepName = 'CHECK_EMPLOYEE_STATUS';
            httpErr.detailsText = httpDetails;
            throw httpErr;
        }

        let data;
        try {
            data = JSON.parse(trimmed);
            if (!data || typeof data !== 'object' || Array.isArray(data)) {
                throw new Error('Unexpected JSON payload');
            }
        } catch (parseErr) {
            const parseDetails = [
                `Step: CHECK_EMPLOYEE_STATUS (Invalid JSON)`,
                `URL: ${usedUrl}${usedFallback ? ' (fallback)' : ''}`,
                `Empno: ${empno}`,
                `Status: HTTP ${response.status} ${response.statusText}`,
                `Content-Type: ${contentType}`,
                `Duration: ${durationMs}ms`,
                `ParseError: ${parseErr.message}`,
                `Body snippet: ${trimmed.slice(0, 400) || '(empty)'}`,
            ].join('\n') + priorAttemptsSection;
            const invalidErr = new Error(`Phản hồi kiểm tra quyền truy cập không hợp lệ (HTTP ${response.status})`);
            invalidErr.stepName = 'CHECK_EMPLOYEE_STATUS';
            invalidErr.detailsText = parseDetails;
            throw invalidErr;
        }

        if (data.allow === true) {
            console.log(`[Access] Allowed for ${empno} via ${usedUrl}`, { role: data.role });
            return {
                allow: true,
                role: data.role || 'user',
                locations: data.locations || [],
                camera_permissions: data.camera_permissions || {},
                session_token: data.session_token || null,
                refresh_token: data.refresh_token || null // Trả về mã 7 ngày
            };
        }

        console.warn(`[Access] Denied for ${empno} via ${usedUrl}. Reason: ${data.reason}`, data.message);
        return {
            allow: false,
            reason: data.reason || 'denied',
            detected_ip: data.detected_ip || null
        };
    };

    return { checkAccess, refreshAccess, loading, error };
}

