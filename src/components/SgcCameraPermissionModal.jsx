import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
    IoClose,
    IoSearch,
    IoVideocamOutline,
    IoEyeOffOutline,
    IoEyeOutline,
    IoHandLeftOutline,
    IoSaveOutline,
    IoLayersOutline,
} from 'react-icons/io5';
import { currentConfig } from '../config/factoryConfig';
import { getSgcAuthHeaders } from '../utils/sgcPermissions';

const LABELS = {
    vi: {
        title: 'Phân quyền Camera',
        subtitle: 'Chọn quyền cho từng camera của người dùng',
        allFloors: 'Tất cả tầng',
        unmapped: 'Chưa gắn bản đồ',
        searchPlaceholder: 'Tìm mã camera, vị trí, IP...',
        bulkHide: 'Ẩn tất cả',
        bulkView: 'Tất cả Chỉ xem',
        bulkInteract: 'Tất cả Tương tác',
        permNone: 'Ẩn',
        permView: 'Chỉ xem',
        permInteract: 'Tương tác',
        summary: '{view} chỉ xem · {interact} tương tác',
        cancel: 'Hủy',
        save: 'Lưu phân quyền',
        saving: 'Đang lưu...',
        loading: 'Đang tải danh sách camera...',
        empty: 'Không tìm thấy camera nào.',
        errLoad: 'Không thể tải dữ liệu phân quyền camera.',
        errSave: 'Lưu phân quyền thất bại.',
        statusOnline: 'Online',
        statusOffline: 'Offline',
    },
    en: {
        title: 'Camera Permissions',
        subtitle: 'Configure per-camera access level for',
        allFloors: 'All floors',
        unmapped: 'Unmapped',
        searchPlaceholder: 'Search camera code, location, IP...',
        bulkHide: 'Hide all',
        bulkView: 'All View-only',
        bulkInteract: 'All Interact',
        permNone: 'Hidden',
        permView: 'View only',
        permInteract: 'Interact',
        summary: '{view} view-only · {interact} interact',
        cancel: 'Cancel',
        save: 'Save Permissions',
        saving: 'Saving...',
        loading: 'Loading cameras...',
        empty: 'No cameras found.',
        errLoad: 'Failed to load camera permissions.',
        errSave: 'Failed to save permissions.',
        statusOnline: 'Online',
        statusOffline: 'Offline',
    },
    'zh-TW': {
        title: '攝影機權限設定',
        subtitle: '設定使用者的各攝影機存取權限：',
        allFloors: '全部樓層',
        unmapped: '未放置於地圖',
        searchPlaceholder: '搜尋攝影機代碼、位置、IP...',
        bulkHide: '全部隱藏',
        bulkView: '全部僅檢視',
        bulkInteract: '全部可互動',
        permNone: '隱藏',
        permView: '僅檢視',
        permInteract: '可互動',
        summary: '{view} 僅檢視 · {interact} 可互動',
        cancel: '取消',
        save: '儲存權限',
        saving: '儲存中...',
        loading: '載入攝影機清單中...',
        empty: '找不到符合的攝影機。',
        errLoad: '無法載入攝影機權限資料。',
        errSave: '儲存權限失敗。',
        statusOnline: '上線',
        statusOffline: '離線',
    },
    km: {
        title: 'កំណត់សិទ្ធិកាមេរ៉ា',
        subtitle: 'កំណត់កម្រិតសិទ្ធិសម្រាប់កាមេរ៉ានីមួយៗរបស់',
        allFloors: 'ជាន់ទាំងអស់',
        unmapped: 'មិនទាន់ដាក់លើផែនទី',
        searchPlaceholder: 'ស្វែងរកកូដកាមេរ៉ា ទីតាំង IP...',
        bulkHide: 'លាក់ទាំងអស់',
        bulkView: 'មើលទាំងអស់',
        bulkInteract: 'អន្តរកម្មទាំងអស់',
        permNone: 'លាក់',
        permView: 'មើលតែប៉ុណ្ណោះ',
        permInteract: 'អន្តរកម្ម',
        summary: '{view} មើល · {interact} អន្តរកម្ម',
        cancel: 'បោះបង់',
        save: 'រក្សាទុកសិទ្ធិ',
        saving: 'កំពុងរក្សាទុក...',
        loading: 'កំពុងផ្ទុកបញ្ជីកាមេរ៉ា...',
        empty: 'រកមិនឃើញកាមេរ៉ាទេ។',
        errLoad: 'មិនអាចផ្ទុកសិទ្ធិកាមេរ៉ាបានទេ។',
        errSave: 'រក្សាទុកសិទ្ធិបរាជ័យ។',
        statusOnline: 'Online',
        statusOffline: 'Offline',
    },
};

function getLabels(lang) {
    if (!lang) return LABELS.vi;
    if (lang === 'zh-TW' || lang.startsWith('zh')) return LABELS['zh-TW'];
    if (lang.startsWith('km')) return LABELS.km;
    if (lang.startsWith('en')) return LABELS.en;
    return LABELS.vi;
}

function formatLocation(loc, lang) {
    if (!loc) return '';
    if (typeof loc === 'string') {
        try {
            const parsed = JSON.parse(loc);
            if (parsed && typeof parsed === 'object') {
                return parsed[lang] || parsed.en || parsed.vi || parsed.km || parsed.cn || '';
            }
            return loc;
        } catch {
            return loc;
        }
    }
    if (typeof loc === 'object') {
        return loc[lang] || loc.en || loc.vi || loc.km || loc.cn || '';
    }
    return '';
}

export default function SgcCameraPermissionModal({ open, user, actorUserData, onClose, onSaved }) {
    const { i18n } = useTranslation('common');
    const L = getLabels(i18n.language);
    const shortLang = i18n.language?.startsWith('zh')
        ? 'cn'
        : i18n.language?.startsWith('km')
            ? 'km'
            : i18n.language?.startsWith('en')
                ? 'en'
                : 'vi';

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [floors, setFloors] = useState([]);
    const [unmapped, setUnmapped] = useState([]);
    const [permissions, setPermissions] = useState({});
    const [activeFloor, setActiveFloor] = useState('__all__');
    const [search, setSearch] = useState('');

    useEffect(() => {
        if (!open || !user?.id) return;
        let cancelled = false;
        setLoading(true);
        setError('');
        setActiveFloor('__all__');
        setSearch('');

        const headers = { ...getSgcAuthHeaders(actorUserData) };
        Promise.all([
            fetch(`${currentConfig.apiBase}/sgc/cameras-by-floor`, { headers }).then((r) => r.json()),
            fetch(`${currentConfig.apiBase}/sgc/users/${user.id}/cameras`, { headers }).then((r) => r.json()),
        ])
            .then(([camRes, permRes]) => {
                if (cancelled) return;
                if (camRes?.ret_code !== 0) {
                    setError(camRes?.msg || L.errLoad);
                    return;
                }
                if (permRes?.ret_code !== 0) {
                    setError(permRes?.msg || L.errLoad);
                    return;
                }
                setFloors(camRes.data?.floors || []);
                setUnmapped(camRes.data?.unmapped || []);
                setPermissions(permRes.data?.permissions || {});
            })
            .catch((err) => {
                if (!cancelled) setError(err.message || L.errLoad);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [open, user?.id, actorUserData, L.errLoad]);

    const visibleCameras = useMemo(() => {
        const list = [];
        const seen = new Set();

        const pushCam = (cam, floorLabel) => {
            const code = String(cam.code || '');
            if (!code || seen.has(code)) return;
            seen.add(code);
            list.push({ ...cam, floorLabel });
        };

        if (activeFloor === '__all__') {
            floors.forEach((f) => {
                (f.cameras || []).forEach((c) => pushCam(c, f.floor_name || f.floor_code));
            });
            unmapped.forEach((c) => pushCam(c, L.unmapped));
        } else if (activeFloor === '__unmapped__') {
            unmapped.forEach((c) => pushCam(c, L.unmapped));
        } else {
            const f = floors.find((fl) => fl.floor_code === activeFloor);
            if (f) {
                (f.cameras || []).forEach((c) => pushCam(c, f.floor_name || f.floor_code));
            }
        }

        const q = search.trim().toLowerCase();
        if (!q) return list;
        return list.filter((c) => {
            const locText = formatLocation(c.location, shortLang).toLowerCase();
            return (
                String(c.code || '').toLowerCase().includes(q) ||
                String(c.ip || '').toLowerCase().includes(q) ||
                locText.includes(q) ||
                String(c.floorLabel || '').toLowerCase().includes(q)
            );
        });
    }, [activeFloor, floors, unmapped, search, shortLang, L.unmapped]);

    const counts = useMemo(() => {
        let view = 0;
        let interact = 0;
        Object.values(permissions).forEach((p) => {
            if (p === 'view') view += 1;
            else if (p === 'interact') interact += 1;
        });
        return { view, interact, total: view + interact };
    }, [permissions]);

    const setCameraPerm = (code, level) => {
        setPermissions((prev) => {
            const next = { ...prev };
            if (level === 'none') {
                delete next[code];
            } else {
                next[code] = level;
            }
            return next;
        });
    };

    const applyBulk = (level) => {
        setPermissions((prev) => {
            const next = { ...prev };
            visibleCameras.forEach((c) => {
                if (level === 'none') delete next[c.code];
                else next[c.code] = level;
            });
            return next;
        });
    };

    const handleSave = async () => {
        if (!user?.id) return;
        setSaving(true);
        setError('');
        try {
            const res = await fetch(`${currentConfig.apiBase}/sgc/users/${user.id}/cameras`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getSgcAuthHeaders(actorUserData),
                },
                body: JSON.stringify({ permissions }),
            });
            const data = await res.json();
            if (data?.ret_code === 0) {
                onSaved?.(user.id, data.data);
                onClose?.();
            } else {
                setError(data?.msg || L.errSave);
            }
        } catch (err) {
            setError(err.message || L.errSave);
        } finally {
            setSaving(false);
        }
    };

    if (!open || !user) return null;

    return (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4 bg-slate-50/70">
                    <div>
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                            <IoVideocamOutline className="text-blue-600" size={20} />
                            {L.title}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {L.subtitle}{' '}
                            <span className="font-mono font-bold text-slate-800">{user.username}</span>
                            {user.name ? ` (${user.name})` : ''}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-xl hover:bg-slate-200/70 text-slate-500 transition-colors"
                    >
                        <IoClose size={20} />
                    </button>
                </div>

                {/* Controls: Floor pills + Search + Bulk actions */}
                <div className="px-6 py-3.5 border-b border-slate-100 space-y-3 bg-white">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveFloor('__all__')}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                                activeFloor === '__all__'
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                            <span className="inline-flex items-center gap-1">
                                <IoLayersOutline size={13} />
                                {L.allFloors}
                            </span>
                        </button>
                        {floors.map((f) => (
                            <button
                                key={f.floor_code}
                                type="button"
                                onClick={() => setActiveFloor(f.floor_code)}
                                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                                    activeFloor === f.floor_code
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                {f.floor_name || f.floor_code}{' '}
                                <span className="opacity-70">({(f.cameras || []).length})</span>
                            </button>
                        ))}
                        {unmapped.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setActiveFloor('__unmapped__')}
                                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                                    activeFloor === '__unmapped__'
                                        ? 'bg-amber-600 text-white border-amber-600'
                                        : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                }`}
                            >
                                {L.unmapped} <span className="opacity-75">({unmapped.length})</span>
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="relative flex-1 min-w-[220px]">
                            <IoSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={L.searchPlaceholder}
                                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                            />
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => applyBulk('none')}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                            >
                                {L.bulkHide}
                            </button>
                            <button
                                type="button"
                                onClick={() => applyBulk('view')}
                                className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                            >
                                {L.bulkView}
                            </button>
                            <button
                                type="button"
                                onClick={() => applyBulk('interact')}
                                className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                            >
                                {L.bulkInteract}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto px-6 py-4 bg-slate-50/40">
                    {error && (
                        <div className="mb-3 px-4 py-2.5 rounded-xl bg-red-50 text-red-600 border border-red-200 text-xs font-semibold">
                            {error}
                        </div>
                    )}

                    {loading ? (
                        <div className="py-12 text-center text-xs text-slate-400">{L.loading}</div>
                    ) : visibleCameras.length === 0 ? (
                        <div className="py-12 text-center text-xs text-slate-400">{L.empty}</div>
                    ) : (
                        <div className="space-y-2">
                            {visibleCameras.map((cam) => {
                                const perm = permissions[cam.code] || 'none';
                                const locText = formatLocation(cam.location, shortLang);
                                const isOnline = String(cam.status || '').toLowerCase() === 'online';
                                return (
                                    <div
                                        key={cam.code}
                                        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border bg-white transition-all ${
                                            perm === 'interact'
                                                ? 'border-emerald-200 shadow-sm'
                                                : perm === 'view'
                                                    ? 'border-blue-200 shadow-sm'
                                                    : 'border-slate-200/80 opacity-85 hover:opacity-100'
                                        }`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`w-2 h-2 rounded-full shrink-0 ${
                                                        isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                                                    }`}
                                                />
                                                <span className="font-mono font-bold text-xs text-slate-900">
                                                    {cam.code}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium">
                                                    {cam.floorLabel}
                                                </span>
                                                {cam.ip && (
                                                    <span className="text-[11px] font-mono text-slate-400 hidden sm:inline">
                                                        {cam.ip}
                                                    </span>
                                                )}
                                            </div>
                                            {locText && (
                                                <p className="text-[11px] text-slate-500 truncate mt-0.5 pl-4">
                                                    {locText}
                                                </p>
                                            )}
                                        </div>

                                        {/* 3-state segmented control */}
                                        <div className="inline-flex rounded-xl p-0.5 bg-slate-100 border border-slate-200 shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => setCameraPerm(cam.code, 'none')}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                                    perm === 'none'
                                                        ? 'bg-white text-slate-700 shadow-sm'
                                                        : 'text-slate-500 hover:text-slate-700'
                                                }`}
                                            >
                                                <IoEyeOffOutline size={13} />
                                                {L.permNone}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setCameraPerm(cam.code, 'view')}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                                    perm === 'view'
                                                        ? 'bg-blue-600 text-white shadow-sm'
                                                        : 'text-slate-500 hover:text-blue-700'
                                                }`}
                                            >
                                                <IoEyeOutline size={13} />
                                                {L.permView}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setCameraPerm(cam.code, 'interact')}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                                                    perm === 'interact'
                                                        ? 'bg-emerald-600 text-white shadow-sm'
                                                        : 'text-slate-500 hover:text-emerald-700'
                                                }`}
                                            >
                                                <IoHandLeftOutline size={13} />
                                                {L.permInteract}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-slate-100 bg-white flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-semibold text-slate-600">
                        {L.summary
                            .replace('{view}', String(counts.view))
                            .replace('{interact}', String(counts.interact))}
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
                        >
                            {L.cancel}
                        </button>
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={saving || loading}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors disabled:opacity-50"
                        >
                            <IoSaveOutline size={15} />
                            {saving ? L.saving : L.save}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
