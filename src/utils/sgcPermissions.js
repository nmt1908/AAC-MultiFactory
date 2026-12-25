import { currentConfig } from '../config/factoryConfig';

export function getStoredUserData() {
    try {
        const raw = localStorage.getItem('userData') || sessionStorage.getItem('userData');
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function getSgcAuthHeaders(userDataOverride = null) {
    if (currentConfig.factoryId !== 'sgc') return {};
    const user = userDataOverride || getStoredUserData();
    if (!user) return {};

    const headers = {};
    const empno = String(user.empno || user.username || '').trim();
    const token = String(user.token || '').trim();
    if (empno) headers['X-User-Empno'] = empno;
    if (token && token !== 'authenticated' && token !== 'guest') {
        headers['X-Session-Token'] = token;
    }
    return headers;
}

export function appendSgcSnapshotAuth(url, userDataOverride = null) {
    if (!url || currentConfig.factoryId !== 'sgc') return url;
    const user = userDataOverride || getStoredUserData();
    if (!user) return url;

    const empno = String(user.empno || user.username || '').trim();
    const token = String(user.token || '').trim();
    const params = new URLSearchParams();
    if (empno) params.set('empno', empno);
    if (token && token !== 'authenticated' && token !== 'guest') {
        params.set('token', token);
    }
    const qs = params.toString();
    if (!qs) return url;
    return `${url}${url.includes('?') ? '&' : '?'}${qs}`;
}

export function isSgcAdmin(userData) {
    if (currentConfig.factoryId !== 'sgc') return true;
    const user = userData || getStoredUserData();
    return String(user?.role || '').toLowerCase() === 'admin';
}

export function getCameraPermission(userData, cameraCode) {
    if (currentConfig.factoryId !== 'sgc') return 'interact';
    const user = userData || getStoredUserData();
    if (isSgcAdmin(user)) return 'interact';
    if (!cameraCode) return null;
    const perms = user?.cameraPermissions || {};
    const p = perms[cameraCode];
    return p === 'interact' || p === 'view' ? p : null;
}

export function canInteractCamera(userData, cameraCode) {
    return getCameraPermission(userData, cameraCode) === 'interact';
}

export function hasAnyCameraPermission(userData) {
    if (currentConfig.factoryId !== 'sgc') return true;
    const user = userData || getStoredUserData();
    if (isSgcAdmin(user)) return true;
    const perms = user?.cameraPermissions || {};
    return Object.keys(perms).length > 0;
}
