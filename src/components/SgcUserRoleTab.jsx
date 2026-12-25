import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
    IoSearch,
    IoRefreshOutline,
    IoShieldCheckmarkOutline,
    IoPersonOutline,
    IoCheckmarkCircleOutline,
    IoVideocamOutline,
} from 'react-icons/io5';
import { currentConfig } from '../config/factoryConfig';
import { getSgcAuthHeaders } from '../utils/sgcPermissions';
import SgcCameraPermissionModal from './SgcCameraPermissionModal';

const LABELS = {
    vi: {
        title: 'Phân quyền người dùng',
        subtitle: 'Cấp hoặc thu hồi quyền Quản trị (Admin) cho các tài khoản đã đăng nhập hệ thống.',
        searchPlaceholder: 'Tìm theo mã nhân viên, tên...',
        refresh: 'Làm mới',
        colUser: 'Tài khoản / Mã NV',
        colName: 'Tên hiển thị',
        colRole: 'Quyền hiện tại',
        colCameraPerm: 'Quyền Camera',
        colLastLogin: 'Đăng nhập gần nhất',
        colActions: 'Thao tác',
        roleAdmin: 'Admin',
        roleUser: 'User (Chỉ xem)',
        makeAdmin: 'Cấp Admin',
        makeUser: 'Chuyển về User',
        configCam: 'Phân quyền Camera',
        camAllAccess: 'Toàn quyền',
        camNone: 'Chưa cấp quyền',
        camSummary: '{total} camera ({interact} tương tác · {view} chỉ xem)',
        okCamPerm: 'Đã lưu phân quyền camera thành công!',
        loading: 'Đang tải danh sách...',
        empty: 'Chưa có người dùng nào.',
        okUpdate: 'Đã cập nhật quyền thành công!',
        errLoad: 'Không thể tải danh sách người dùng.',
        errUpdate: 'Cập nhật quyền thất bại.',
        selfBadge: 'Bạn',
    },
    en: {
        title: 'User Permissions',
        subtitle: 'Grant or revoke Admin access for users who have signed in.',
        searchPlaceholder: 'Search by username, name...',
        refresh: 'Refresh',
        colUser: 'Username / EmpNo',
        colName: 'Display Name',
        colRole: 'Role',
        colCameraPerm: 'Camera Access',
        colLastLogin: 'Last Login',
        colActions: 'Actions',
        roleAdmin: 'Admin',
        roleUser: 'User (View Only)',
        makeAdmin: 'Make Admin',
        makeUser: 'Set User',
        configCam: 'Camera Access',
        camAllAccess: 'Full access',
        camNone: 'No cameras assigned',
        camSummary: '{total} cams ({interact} interact · {view} view)',
        okCamPerm: 'Camera permissions saved!',
        loading: 'Loading users...',
        empty: 'No users found.',
        okUpdate: 'Role updated successfully!',
        errLoad: 'Failed to load users.',
        errUpdate: 'Failed to update role.',
        selfBadge: 'You',
    },
    'zh-TW': {
        title: '權限管理',
        subtitle: '為已登入的帳號授予或取消管理員（Admin）權限。',
        searchPlaceholder: '搜尋帳號或名稱...',
        refresh: '重新整理',
        colUser: '帳號 / 工號',
        colName: '顯示名稱',
        colRole: '目前權限',
        colCameraPerm: '攝影機權限',
        colLastLogin: '最後登入',
        colActions: '操作',
        roleAdmin: 'Admin',
        roleUser: 'User (僅檢視)',
        makeAdmin: '設為 Admin',
        makeUser: '改為 User',
        configCam: '攝影機權限',
        camAllAccess: '完整權限',
        camNone: '尚未分配',
        camSummary: '{total} 台（{interact} 可互動 · {view} 僅檢視）',
        okCamPerm: '攝影機權限已儲存！',
        loading: '載入中...',
        empty: '找不到使用者。',
        okUpdate: '權限更新成功！',
        errLoad: '無法載入使用者清單。',
        errUpdate: '權限更新失敗。',
        selfBadge: '您',
    },
    km: {
        title: 'កំណត់សិទ្ធិអ្នកប្រើ',
        subtitle: 'ផ្តល់ ឬដកសិទ្ធិអ្នកគ្រប់គ្រង (Admin) សម្រាប់គណនីដែលបានចូលប្រព័ន្ធ។',
        searchPlaceholder: 'ស្វែងរកតាមគណនី ឬឈ្មោះ...',
        refresh: 'ផ្ទុកឡើងវិញ',
        colUser: 'គណនី / លេខកូដ',
        colName: 'ឈ្មោះ',
        colRole: 'សិទ្ធិបច្ចុប្បន្ន',
        colCameraPerm: 'សិទ្ធិកាមេរ៉ា',
        colLastLogin: 'ចូលចុងក្រោយ',
        colActions: 'សកម្មភាព',
        roleAdmin: 'Admin',
        roleUser: 'User (មើលតែប៉ុណ្ណោះ)',
        makeAdmin: 'ផ្តល់ Admin',
        makeUser: 'ប្តូរទៅ User',
        configCam: 'សិទ្ធិកាមេរ៉ា',
        camAllAccess: 'សិទ្ធិពេញលេញ',
        camNone: 'មិនទាន់កំណត់',
        camSummary: '{total} កាមេរ៉ា ({interact} អន្តរកម្ម · {view} មើល)',
        okCamPerm: 'បានរក្សាទុកសិទ្ធិកាមេរ៉ា!',
        loading: 'កំពុងផ្ទុក...',
        empty: 'មិនមានអ្នកប្រើទេ។',
        okUpdate: 'បានកែប្រែសិទ្ធិដោយជោគជ័យ!',
        errLoad: 'មិនអាចផ្ទុកបញ្ជីអ្នកប្រើបានទេ។',
        errUpdate: 'កែប្រែសិទ្ធិបរាជ័យ។',
        selfBadge: 'អ្នក',
    },
};

function getLabels(lang) {
    if (!lang) return LABELS.vi;
    if (lang === 'zh-TW' || lang.startsWith('zh')) return LABELS['zh-TW'];
    if (lang.startsWith('km')) return LABELS.km;
    if (lang.startsWith('en')) return LABELS.en;
    return LABELS.vi;
}

export default function SgcUserRoleTab({ userData }) {
    const { i18n } = useTranslation('common');
    const L = getLabels(i18n.language);

    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState(null);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState({ type: '', message: '' });
    const [permTargetUser, setPermTargetUser] = useState(null);

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`${currentConfig.apiBase}/sgc/users`, {
                headers: { ...getSgcAuthHeaders(userData) },
            });
            const data = await res.json();
            if (data.ret_code === 0 && Array.isArray(data.data)) {
                setUsers(data.data);
            } else {
                setStatus({ type: 'error', message: data.msg || L.errLoad });
            }
        } catch (err) {
            setStatus({ type: 'error', message: err.message || L.errLoad });
        } finally {
            setLoading(false);
        }
    }, [L.errLoad, userData]);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const handleToggleRole = async (u) => {
        const nextRole = u.role === 'admin' ? 'user' : 'admin';
        setBusyId(u.id);
        setStatus({ type: '', message: '' });
        try {
            const res = await fetch(`${currentConfig.apiBase}/sgc/users/role`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getSgcAuthHeaders(userData) },
                body: JSON.stringify({ id: u.id, role: nextRole }),
            });
            const data = await res.json();
            if (data.ret_code === 0) {
                setUsers((prev) =>
                    prev.map((item) => (item.id === u.id ? { ...item, role: nextRole } : item))
                );
                setStatus({ type: 'success', message: L.okUpdate });
            } else {
                setStatus({ type: 'error', message: data.msg || L.errUpdate });
            }
        } catch (err) {
            setStatus({ type: 'error', message: err.message || L.errUpdate });
        } finally {
            setBusyId(null);
        }
    };

    const filtered = users.filter((u) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
            String(u.username || '').toLowerCase().includes(q) ||
            String(u.name || '').toLowerCase().includes(q) ||
            String(u.role || '').toLowerCase().includes(q)
        );
    });

    const isSelf = (u) => {
        const me = [userData?.username, userData?.empno].filter(Boolean).map((x) => String(x).toLowerCase());
        return me.includes(String(u.username || '').toLowerCase());
    };

    return (
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/60 space-y-5">
            {status.message && (
                <div
                    className={`px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                        status.type === 'error'
                            ? 'bg-red-50 text-red-600 border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                >
                    <IoCheckmarkCircleOutline size={16} />
                    <span>{status.message}</span>
                </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                            <IoShieldCheckmarkOutline className="text-emerald-600" size={20} />
                            {L.title}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">{L.subtitle}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <IoSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder={L.searchPlaceholder}
                                className="pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                            />
                        </div>
                        <button
                            onClick={fetchUsers}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                            <IoRefreshOutline size={14} />
                            {L.refresh}
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="text-[11px] uppercase font-bold text-slate-500 bg-slate-50 border-b border-slate-200">
                                <th className="px-5 py-3">{L.colUser}</th>
                                <th className="px-5 py-3">{L.colName}</th>
                                <th className="px-5 py-3">{L.colRole}</th>
                                <th className="px-5 py-3">{L.colCameraPerm}</th>
                                <th className="px-5 py-3">{L.colLastLogin}</th>
                                <th className="px-5 py-3 text-right">{L.colActions}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                                        {L.loading}
                                    </td>
                                </tr>
                            ) : filtered.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                                        {L.empty}
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((u) => {
                                    const admin = u.role === 'admin';
                                    const self = isSelf(u);
                                    const total = Number(u.camera_total || 0);
                                    const viewCnt = Number(u.view_count || 0);
                                    const interactCnt = Number(u.interact_count || 0);
                                    return (
                                        <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-5 py-3 font-mono font-bold text-slate-900">
                                                {u.username}
                                                {self && (
                                                    <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px] font-sans">
                                                        {L.selfBadge}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3 text-slate-700">{u.name || '-'}</td>
                                            <td className="px-5 py-3">
                                                <span
                                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                                        admin
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : 'bg-slate-100 text-slate-600 border-slate-200'
                                                    }`}
                                                >
                                                    {admin ? <IoShieldCheckmarkOutline size={12} /> : <IoPersonOutline size={12} />}
                                                    {admin ? L.roleAdmin : L.roleUser}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3">
                                                {admin ? (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50/70 text-emerald-700 border border-emerald-200/70">
                                                        {L.camAllAccess}
                                                    </span>
                                                ) : total === 0 ? (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                                        {L.camNone}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                                        {L.camSummary
                                                            .replace('{total}', String(total))
                                                            .replace('{interact}', String(interactCnt))
                                                            .replace('{view}', String(viewCnt))}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3 text-slate-500">
                                                {u.last_login_at ? new Date(u.last_login_at).toLocaleString() : '-'}
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    {!admin && (
                                                        <button
                                                            onClick={() => setPermTargetUser(u)}
                                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all border bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                                                        >
                                                            <IoVideocamOutline size={13} />
                                                            {L.configCam}
                                                        </button>
                                                    )}
                                                    <button
                                                        disabled={busyId === u.id || self}
                                                        onClick={() => handleToggleRole(u)}
                                                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all border disabled:opacity-40 disabled:cursor-not-allowed ${
                                                            admin
                                                                ? 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                                                : 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                                                        }`}
                                                    >
                                                        {admin ? L.makeUser : L.makeAdmin}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <SgcCameraPermissionModal
                open={Boolean(permTargetUser)}
                user={permTargetUser}
                actorUserData={userData}
                onClose={() => setPermTargetUser(null)}
                onSaved={(userId, summary) => {
                    setUsers((prev) =>
                        prev.map((item) =>
                            item.id === userId
                                ? {
                                      ...item,
                                      camera_total: summary.camera_total,
                                      view_count: summary.view_count,
                                      interact_count: summary.interact_count,
                                  }
                                : item
                        )
                    );
                    setStatus({ type: 'success', message: L.okCamPerm });
                }}
            />
        </div>
    );
}
