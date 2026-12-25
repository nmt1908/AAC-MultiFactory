import mapVG from '../assets/images/mapNetCang_cropped3.png';
import mapCH from '../assets/images/LatestMapChiHungNetCang.png';
import mapCHTang1 from '../assets/images/CH_Tang1.png';
import mapCHTang2 from '../assets/images/CH_Tang2.png';
import mapCHTang2QC from '../assets/images/LayoutCHLau2QC.png';
import mapCHTang3 from '../assets/images/CH_Tang3.png';
import mapCHTang3QC from '../assets/images/LayoutCHLau3.png';
import mapCHTang4 from '../assets/images/CH_Tang4.png';
import mapCHTang5 from '../assets/images/CH_Tang5.png';
import mapSGCSample from '../assets/images/SGC_SampleLayout.png';

const VG_DOMAIN_HOST = 'gmo021.cansportsvg.com';
const VG_FALLBACK_IP_HOST = '10.1.16.89';
const VG_ORIGIN_STORAGE_KEY = 'vg_active_api_origin';

const SGC_IP_HOST = '10.17.1.111';
const SGC_DIRECT_PORT = '8001';
const SGC_ORIGIN_STORAGE_KEY = 'sgc_active_api_origin';

function getCurrentProtocol() {
    if (typeof window !== 'undefined' && window.location?.protocol === 'https:') {
        return 'https:';
    }
    return 'http:';
}

function getAllowedVgOrigins(protocol) {
    return new Set([
        `${protocol}//${VG_FALLBACK_IP_HOST}`,
        `${protocol}//${VG_DOMAIN_HOST}`,
    ]);
}

function getAllowedSgcOrigins(protocol) {
    return new Set([
        `${protocol}//${SGC_IP_HOST}`,
        `http://${SGC_IP_HOST}`,
        `http://${SGC_IP_HOST}:${SGC_DIRECT_PORT}`,
    ]);
}

function resolveVgOrigin() {
    if (import.meta.env.VITE_API_ORIGIN) {
        return import.meta.env.VITE_API_ORIGIN.replace(/\/+$/, '');
    }
    const protocol = getCurrentProtocol();
    if (typeof window !== 'undefined' && window.location) {
        try {
            const cachedOrigin = sessionStorage.getItem(VG_ORIGIN_STORAGE_KEY);
            if (cachedOrigin && getAllowedVgOrigins(protocol).has(cachedOrigin)) {
                return cachedOrigin;
            }
        } catch {
            // sessionStorage unavailable
        }

        const { hostname, port, origin } = window.location;
        const isStandardPort = port === '' || port === '80' || port === '443';
        // Nếu truy cập trực tiếp từ server production VG (IP nội bộ 10.1.16.89 hoặc domain cansportsvg.com),
        // dùng luôn origin hiện tại (same-origin) để tránh lỗi DNS nội bộ, CORS và HTTPS Mixed Content.
        if (
            isStandardPort &&
            (hostname === VG_FALLBACK_IP_HOST ||
                hostname === 'cansportsvg.com' ||
                hostname.endsWith('.cansportsvg.com'))
        ) {
            return origin;
        }
    }
    // Local dev/preview hoặc truy cập từ host khác -> ưu tiên IP nội bộ để không phụ thuộc DNS public
    return `${protocol}//${VG_FALLBACK_IP_HOST}`;
}

function buildVgFallbackOrigins(primaryOrigin) {
    const protocol = getCurrentProtocol();
    const ipOrigin = `${protocol}//${VG_FALLBACK_IP_HOST}`;
    const domainOrigin = `${protocol}//${VG_DOMAIN_HOST}`;
    return [...new Set([primaryOrigin, ipOrigin, domainOrigin].filter(Boolean))];
}

function resolveSgcOrigin() {
    if (import.meta.env.VITE_API_ORIGIN) {
        return import.meta.env.VITE_API_ORIGIN.replace(/\/+$/, '');
    }
    const protocol = getCurrentProtocol();
    if (typeof window !== 'undefined' && window.location) {
        try {
            const cachedOrigin = sessionStorage.getItem(SGC_ORIGIN_STORAGE_KEY);
            if (cachedOrigin && getAllowedSgcOrigins(protocol).has(cachedOrigin)) {
                return cachedOrigin;
            }
        } catch {
            // sessionStorage unavailable
        }

        const { hostname, port, origin } = window.location;
        const isStandardPort = port === '' || port === '80' || port === '443';
        if (isStandardPort && hostname === SGC_IP_HOST) {
            return origin;
        }
    }
    return `${protocol}//${SGC_IP_HOST}`;
}

function buildSgcFallbackOrigins(primaryOrigin) {
    const protocol = getCurrentProtocol();
    const proxyOrigin = `${protocol}//${SGC_IP_HOST}`;
    const directOrigin = protocol === 'http:' ? `http://${SGC_IP_HOST}:${SGC_DIRECT_PORT}` : '';
    return [...new Set([primaryOrigin, proxyOrigin, directOrigin].filter(Boolean))];
}

const vgOrigin = resolveVgOrigin();
const sgcOrigin = resolveSgcOrigin();

const configs = {
    vg: {
        name: 'Nhà máy VG',
        authEnabled: true,
        hasFloors: true,
        apiOrigin: vgOrigin,
        fallbackOrigins: buildVgFallbackOrigins(vgOrigin),
        loginPath: '/api/global-user/login',
        apiBase: `${vgOrigin}/api/cctv`,
        snapshotBase: 'http://10.13.34.154:8001/api/cctv/proxy/snapshot',
        sensorApiBase: 'http://10.13.34.166:4002/external/recent-readings',
        sensorConfigBase: 'http://10.13.34.166:4002/external/sensor-configs',
        sensorWsBase: 'ws://10.13.34.166:4002/external/ws',
        storageBase: `${vgOrigin}/api/storage/app/cctv/`,
        mapImage: mapVG,
        aspectRatio: "9187 / 4448",
        useSidePanelMargin: true,
        useLevelSwitcher: false,
        floors: [
            { id: 'lower', labelKey: 'camera.typeLower' },
            { id: 'upper', labelKey: 'camera.typeUpper' },
        ],
    },
    ch: {
        name: 'Nhà máy CH',
        authEnabled: true,
        hasFloors: true,
        apiOrigin: 'http://10.1.1.101:8001',
        fallbackOrigins: ['http://10.1.1.101:8001'],
        loginPath: '/api/cctv/ch-login-aac',
        apiBase: 'http://10.1.1.101:8001/api/cctv',
        snapshotBase: 'http://10.1.1.101:8001/api/cctv/snapshot',
        sensorApiBase: 'http://10.1.1.250:4002/external/recent-readings',
        sensorConfigBase: 'http://10.1.1.250:4002/external/sensor-configs',
        sensorWsBase: 'ws://10.1.1.250:4002/external/ws',
        storageBase: 'http://10.1.1.101:8001/api/storage/',
        mapImage: mapCH,
        aspectRatio: "9332 / 6096",
        useSidePanelMargin: false,
        useLevelSwitcher: true,
        floors: [
            { id: 'floor1', labelKey: 'floor.1', mapImage: mapCHTang1 },
            { id: 'floor2', labelKey: 'floor.2', mapImage: mapCHTang2 },
            { id: 'floor2qc', labelKey: 'floor.2qc', mapImage: mapCHTang2QC },
            { id: 'floor3', labelKey: 'floor.3', mapImage: mapCHTang3 },
            { id: 'floor3qc', labelKey: 'floor.3qc', mapImage: mapCHTang3QC },
            { id: 'floor4', labelKey: 'floor.4', mapImage: mapCHTang4 },
            { id: 'floor5', labelKey: 'floor.5', mapImage: mapCHTang5 },
        ],
    },
    sgc: {
        name: 'Can Sports Cambodia (SGC)',
        authEnabled: true,
        simpleAuth: false,
        hasFloors: false,
        apiOrigin: sgcOrigin,
        fallbackOrigins: buildSgcFallbackOrigins(sgcOrigin),
        loginPath: '/api/cctv/sgc-login',
        apiBase: `${sgcOrigin}/api/cctv`,
        snapshotBase: `${sgcOrigin}/api/cctv/proxy/snapshot`,
        sensorApiBase: '',
        sensorConfigBase: '',
        sensorWsBase: '',
        storageBase: `${sgcOrigin}/api/storage/`,
        mapImage: mapSGCSample,
        aspectRatio: "2560 / 1440",
        useSidePanelMargin: false,
        useLevelSwitcher: false,
        floors: [],
    },
};

const rawFactoryId = (import.meta.env.VITE_FACTORY_ID || 'vg').toLowerCase();
const factoryId = configs[rawFactoryId] ? rawFactoryId : 'vg';
const selectedConfig = configs[factoryId];
export const currentConfig = { ...selectedConfig, factoryId };

export function setActiveApiOrigin(origin) {
    if (!origin) return;
    if (currentConfig.factoryId !== 'vg' && currentConfig.factoryId !== 'sgc') return;
    const cleanOrigin = origin.replace(/\/+$/, '');
    if (currentConfig.apiOrigin === cleanOrigin) return;
    currentConfig.apiOrigin = cleanOrigin;
    currentConfig.apiBase = `${cleanOrigin}/api/cctv`;

    if (currentConfig.factoryId === 'vg') {
        currentConfig.storageBase = `${cleanOrigin}/api/storage/app/cctv/`;
        currentConfig.fallbackOrigins = buildVgFallbackOrigins(cleanOrigin);
        try {
            sessionStorage.setItem(VG_ORIGIN_STORAGE_KEY, cleanOrigin);
        } catch {
            // Ignore sessionStorage errors in restricted browsers
        }
    } else if (currentConfig.factoryId === 'sgc') {
        currentConfig.snapshotBase = `${cleanOrigin}/api/cctv/proxy/snapshot`;
        currentConfig.storageBase = `${cleanOrigin}/api/storage/`;
        currentConfig.fallbackOrigins = buildSgcFallbackOrigins(cleanOrigin);
        try {
            sessionStorage.setItem(SGC_ORIGIN_STORAGE_KEY, cleanOrigin);
        } catch {
            // Ignore sessionStorage errors in restricted browsers
        }
    }
}
