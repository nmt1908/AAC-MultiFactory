// src/utils/authFetch.js
import { currentConfig, setActiveApiOrigin } from '../config/factoryConfig';

const IPV4_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;

export function diagnoseFetchError(err, targetUrl) {
    const pageUrl = typeof window !== 'undefined' ? window.location.href : 'N/A';
    const pageOrigin = typeof window !== 'undefined' ? window.location.origin : 'N/A';
    const pageProtocol = typeof window !== 'undefined' ? window.location.protocol : 'N/A';
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;

    let parsedTarget = null;
    try {
        parsedTarget = new URL(targetUrl, pageOrigin !== 'N/A' ? pageOrigin : undefined);
    } catch {
        parsedTarget = null;
    }

    let code = 'NETWORK_ERROR';
    let diagnosis = `Không thể kết nối tới ${targetUrl}.`;

    if (!online) {
        code = 'BROWSER_OFFLINE';
        diagnosis = 'Trình duyệt đang ngoại tuyến (mất kết nối mạng LAN/Wi-Fi).';
    } else if (err?.name === 'AbortError') {
        code = 'REQUEST_TIMEOUT';
        diagnosis = `Quá thời gian chờ phản hồi từ máy chủ (${targetUrl}). Có thể bị chặn firewall/proxy hoặc DNS bị treo.`;
    } else if (pageProtocol === 'https:' && parsedTarget?.protocol === 'http:') {
        code = 'MIXED_CONTENT';
        diagnosis = `Lỗi Mixed Content: trang đang mở bằng HTTPS (${pageOrigin}) nhưng gọi API HTTP (${targetUrl}) nên bị trình duyệt chặn.`;
    } else if (parsedTarget && pageOrigin !== 'N/A' && parsedTarget.origin !== pageOrigin) {
        if (!IPV4_REGEX.test(parsedTarget.hostname)) {
            code = 'DNS_OR_CORS_BLOCKED';
            diagnosis = `Không phân giải được tên miền "${parsedTarget.hostname}" trên mạng nội bộ (ERR_NAME_NOT_RESOLVED), hoặc bị chặn bởi Firewall/Proxy/CORS.`;
        } else if (parsedTarget.protocol === 'https:') {
            code = 'HTTPS_CROSS_ORIGIN_OR_CERT';
            diagnosis = `Không thể kết nối HTTPS tới ${parsedTarget.origin} (chứng chỉ SSL tự ký/không khớp IP, firewall nội bộ chặn, hoặc lỗi CORS).`;
        } else {
            code = 'CROSS_ORIGIN_UNREACHABLE';
            diagnosis = `Không thể kết nối tới IP/Port ${parsedTarget.origin} (sai tuyến mạng nội bộ, firewall chặn, hoặc lỗi CORS).`;
        }
    } else if (parsedTarget?.protocol === 'https:') {
        code = 'HTTPS_OR_SERVER_UNREACHABLE';
        diagnosis = `Không kết nối được tới ${parsedTarget.origin} (server tắt, rớt mạng nội bộ, hoặc chứng chỉ HTTPS tự ký chưa được chấp nhận).`;
    } else {
        code = 'SERVER_UNREACHABLE';
        diagnosis = `Không kết nối được tới máy chủ ${parsedTarget?.origin || targetUrl} (server tắt hoặc rớt mạng nội bộ).`;
    }

    return {
        code,
        diagnosis,
        errorName: err?.name || 'Error',
        errorMessage: err?.message || String(err),
        targetUrl,
        pageUrl,
        pageOrigin,
        pageProtocol,
        online,
        factoryId: currentConfig.factoryId,
        timestamp: new Date().toISOString(),
    };
}

export function buildApiCandidates(pathSuffix) {
    const origins = currentConfig.fallbackOrigins || [currentConfig.apiOrigin];
    const seen = new Set();
    const candidates = [];

    for (const origin of origins) {
        if (!origin) continue;
        const cleanOrigin = origin.replace(/\/+$/, '');
        const url = `${cleanOrigin}${pathSuffix}`;
        if (seen.has(url)) continue;
        seen.add(url);
        candidates.push({ origin: cleanOrigin, url });
    }

    return candidates;
}

export function formatAttemptsLog(stepName, attempts) {
    const pageUrl = typeof window !== 'undefined' ? window.location.href : 'N/A';
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const header = [
        `Step: ${stepName}`,
        `Factory: ${currentConfig.factoryId}`,
        `Page: ${pageUrl}`,
        `Online: ${online}`,
        `Time: ${new Date().toISOString()}`,
    ];

    const lines = attempts.map((a, idx) => [
        `--- Attempt #${idx + 1} ---`,
        `URL: ${a.targetUrl}`,
        `Duration: ${a.durationMs}ms`,
        `Code: ${a.code}`,
        `Error: ${a.errorName}: ${a.errorMessage}`,
        `Chẩn đoán: ${a.diagnosis}`,
    ].join('\n'));

    return [...header, ...lines].join('\n');
}

export async function fetchWithFallback(candidates, fetchOptions = {}, meta = {}) {
    const { stepName = 'API_REQUEST', timeoutMs = 12000 } = meta;
    const attempts = [];

    for (let i = 0; i < candidates.length; i++) {
        const { origin, url } = candidates[i];
        const controller = new AbortController();
        const timerId = setTimeout(() => controller.abort(), timeoutMs);
        const startTime = performance.now();

        console.info(`[AuthFetch][${stepName}] Attempt ${i + 1}/${candidates.length} -> ${fetchOptions.method || 'GET'} ${url}`, {
            factoryId: currentConfig.factoryId,
            pageUrl: typeof window !== 'undefined' ? window.location.href : 'N/A',
            online: typeof navigator !== 'undefined' ? navigator.onLine : true,
        });

        try {
            const response = await fetch(url, {
                ...fetchOptions,
                signal: controller.signal,
            });
            clearTimeout(timerId);

            const durationMs = Math.round(performance.now() - startTime);
            console.info(`[AuthFetch][${stepName}] Response from ${url}`, {
                status: response.status,
                statusText: response.statusText,
                contentType: response.headers.get('content-type'),
                durationMs,
                usedFallback: i > 0,
            });

            // Chỉ chuyển active origin (VG/SGC) khi fallback trả về phản hồi từ backend sống (tránh proxy 404/407/5xx)
            const isLiveBackendResponse =
                response.status < 500 && response.status !== 404 && response.status !== 407;
            if (
                i > 0 &&
                origin &&
                (currentConfig.factoryId === 'vg' || currentConfig.factoryId === 'sgc') &&
                isLiveBackendResponse
            ) {
                console.warn(`[AuthFetch][${stepName}] Switched active ${currentConfig.factoryId.toUpperCase()} API origin -> ${origin}`);
                setActiveApiOrigin(origin);
            }

            return {
                response,
                usedOrigin: origin,
                usedUrl: url,
                durationMs,
                usedFallback: i > 0,
                attempts,
            };
        } catch (err) {
            clearTimeout(timerId);
            const durationMs = Math.round(performance.now() - startTime);
            const diag = diagnoseFetchError(err, url);
            const attemptRecord = {
                attempt: i + 1,
                origin,
                durationMs,
                ...diag,
            };
            attempts.push(attemptRecord);

            console.error(`[AuthFetch][${stepName}] Attempt #${i + 1} FAILED (${diag.code})`, attemptRecord);

            if (i < candidates.length - 1) {
                console.warn(`[AuthFetch][${stepName}] Retrying with fallback -> ${candidates[i + 1].url}`);
            }
        }
    }

    const firstAttempt = attempts[0];
    const detailsText = formatAttemptsLog(stepName, attempts);
    const fallbackNote =
        attempts.length > 1
            ? ` Đã thử thêm ${attempts.length - 1} địa chỉ dự phòng nhưng vẫn không kết nối được.`
            : '';

    const summaryError = new Error(
        `${firstAttempt?.diagnosis || 'Không thể kết nối tới máy chủ.'}${fallbackNote} (${firstAttempt?.errorMessage || 'Failed to fetch'})`
    );
    summaryError.isNetworkError = true;
    summaryError.stepName = stepName;
    summaryError.attempts = attempts;
    summaryError.detailsText = detailsText;
    throw summaryError;
}

