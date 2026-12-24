import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IoClose, IoSaveOutline, IoVideocamOutline } from 'react-icons/io5';
import { currentConfig } from '../config/factoryConfig';

const LABELS = {
    vi: {
        title: 'Thêm Camera lên Layout hiện tại',
        subtitle: 'Tạo camera mới và gắn thẳng vào {{floor}}',
        code: 'Mã Camera *',
        ip: 'Địa chỉ IP *',
        username: 'Tài khoản',
        password: 'Mật khẩu',
        threshold: 'Ngưỡng AI (0–1)',
        camType: 'Loại camera',
        typeLower: 'Góc thường (lower)',
        typeUpper: 'Góc cao (upper)',
        type360: 'Camera 360°',
        secondPath: 'Dùng luồng phụ (use_second_path)',
        posX: 'Tọa độ X (%)',
        posY: 'Tọa độ Y (%)',
        location: 'Vị trí (đa ngôn ngữ)',
        save: 'Thêm & Gắn lên bản đồ',
        saving: 'Đang lưu...',
        cancel: 'Hủy',
        errRequired: 'Vui lòng nhập Mã Camera và Địa chỉ IP.',
        errFail: 'Không thể thêm camera.',
        okMsg: 'Đã thêm camera lên bản đồ!',
    },
    en: {
        title: 'Add Camera to Current Layout',
        subtitle: 'Create camera and place directly on {{floor}}',
        code: 'Camera Code *',
        ip: 'IP Address *',
        username: 'Username',
        password: 'Password',
        threshold: 'AI Threshold (0–1)',
        camType: 'Camera Type',
        typeLower: 'Standard (lower)',
        typeUpper: 'Overhead (upper)',
        type360: '360° Camera',
        secondPath: 'Use secondary stream (use_second_path)',
        posX: 'Position X (%)',
        posY: 'Position Y (%)',
        location: 'Location (multi-language)',
        save: 'Add & Place on Map',
        saving: 'Saving...',
        cancel: 'Cancel',
        errRequired: 'Camera Code and IP Address are required.',
        errFail: 'Failed to add camera.',
        okMsg: 'Camera added to map!',
    },
    'zh-TW': {
        title: '在目前配置圖新增攝影機',
        subtitle: '建立新攝影機並直接放置於 {{floor}}',
        code: '攝影機代碼 *',
        ip: 'IP 位址 *',
        username: '帳號',
        password: '密碼',
        threshold: 'AI 閾值 (0–1)',
        camType: '攝影機類型',
        typeLower: '標準視角 (lower)',
        typeUpper: '高處視角 (upper)',
        type360: '360° 攝影機',
        secondPath: '使用副碼流 (use_second_path)',
        posX: '座標 X (%)',
        posY: '座標 Y (%)',
        location: '位置（多語言）',
        save: '新增並放置於地圖',
        saving: '儲存中...',
        cancel: '取消',
        errRequired: '請輸入攝影機代碼與 IP 位址。',
        errFail: '無法新增攝影機。',
        okMsg: '已將攝影機新增至地圖！',
    },
    km: {
        title: 'បន្ថែមកាមេរ៉ាលើប្លង់បច្ចុប្បន្ន',
        subtitle: 'បង្កើតកាមេរ៉ាថ្មី ហើយដាក់ផ្ទាល់លើ {{floor}}',
        code: 'លេខកូដកាមេរ៉ា *',
        ip: 'អាសយដ្ឋាន IP *',
        username: 'ឈ្មោះអ្នកប្រើប្រាស់',
        password: 'ពាក្យសម្ងាត់',
        threshold: 'កម្រិត AI (0–1)',
        camType: 'ប្រភេទកាមេរ៉ា',
        typeLower: 'មុំធម្មតា (lower)',
        typeUpper: 'មុំខ្ពស់ (upper)',
        type360: 'កាមេរ៉ា 360°',
        secondPath: 'ប្រើស្ទ្រីមរង (use_second_path)',
        posX: 'ទីតាំង X (%)',
        posY: 'ទីតាំង Y (%)',
        location: 'ទីតាំង (ពហុភាសា)',
        save: 'បន្ថែម និងដាក់លើផែនទី',
        saving: 'កំពុងរក្សាទុក...',
        cancel: 'បោះបង់',
        errRequired: 'សូមបញ្ចូលលេខកូដកាមេរ៉ា និងអាសយដ្ឋាន IP។',
        errFail: 'មិនអាចបន្ថែមកាមេរ៉ាបានទេ។',
        okMsg: 'បានបន្ថែមកាមេរ៉ាលើផែនទីរួចរាល់!',
    },
};

function getLabels(lang) {
    if (!lang) return LABELS.vi;
    if (lang === 'zh-TW' || lang.startsWith('zh')) return LABELS['zh-TW'];
    if (lang.startsWith('km')) return LABELS.km;
    if (lang.startsWith('en')) return LABELS.en;
    return LABELS.vi;
}

export default function AddCameraOnMapModal({ open, onClose, activeLayout, floorCode, initialPos = { x: 50, y: 50 }, onSuccess }) {
    const { i18n } = useTranslation('common');
    const L = getLabels(i18n.language);

    const [form, setForm] = useState({
        code: '',
        ip: '',
        username: 'ps',
        password: '',
        threshold: 0.6,
        cam_type: 'lower',
        use_second_path: false,
        x_percent: initialPos.x ?? 50,
        y_percent: initialPos.y ?? 50,
        location: { vi: '', en: '', cn: '', km: '' },
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    if (!open) return null;

    const floorLabel = activeLayout ? `${activeLayout.floor_name} (v${activeLayout.version})` : floorCode || 'main';
    const isSGC = currentConfig.factoryId === 'sgc';
    const langs = isSGC ? ['km', 'en', 'cn'] : ['vi', 'en', 'cn'];

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.code.trim() || !form.ip.trim()) {
            setError(L.errRequired);
            return;
        }
        setSaving(true);
        setError('');
        try {
            const res = await fetch(`${currentConfig.apiBase}/ai/add_camera`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    code: form.code.trim().toUpperCase(),
                    ip: form.ip.trim(),
                    username: form.username.trim() || 'ps',
                    password: form.password.trim() || 'ps@12345',
                    threshold: Number(form.threshold) || 0.6,
                    use_second_path: form.use_second_path ? 1 : 0,
                    location: JSON.stringify(form.location),
                    place_on_layout: true,
                    floor_code: activeLayout?.floor_code || floorCode || 'main',
                    layout_version_id: activeLayout?.id,
                    cam_type: form.cam_type,
                    x_percent: Number(form.x_percent) || 50,
                    y_percent: Number(form.y_percent) || 50,
                }),
            });
            const data = await res.json();
            if (data.ret_code === 0) {
                setForm({
                    code: '',
                    ip: '',
                    username: 'ps',
                    password: '',
                    threshold: 0.6,
                    cam_type: 'lower',
                    use_second_path: false,
                    x_percent: 50,
                    y_percent: 50,
                    location: { vi: '', en: '', cn: '', km: '' },
                });
                onSuccess?.(L.okMsg);
                onClose?.();
            } else {
                setError(data.msg || L.errFail);
            }
        } catch (err) {
            setError(err.message || L.errFail);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[130] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                            <IoVideocamOutline size={18} />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-slate-900">{L.title}</h3>
                            <p className="text-xs text-slate-500">{L.subtitle.replace('{{floor}}', floorLabel)}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-full text-slate-400 hover:bg-slate-200/60">
                        <IoClose size={22} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                    {error && (
                        <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                            {error}
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{L.code}</label>
                            <input
                                type="text"
                                placeholder="SGC_CAM_01"
                                value={form.code}
                                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-bold uppercase"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{L.ip}</label>
                            <input
                                type="text"
                                placeholder="10.17.x.x"
                                value={form.ip}
                                onChange={(e) => setForm({ ...form, ip: e.target.value })}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{L.username}</label>
                            <input
                                type="text"
                                value={form.username}
                                onChange={(e) => setForm({ ...form, username: e.target.value })}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{L.password}</label>
                            <input
                                type="password"
                                placeholder="ps@12345"
                                value={form.password}
                                onChange={(e) => setForm({ ...form, password: e.target.value })}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{L.threshold}</label>
                            <input
                                type="number"
                                step="0.05"
                                min="0"
                                max="1"
                                value={form.threshold}
                                onChange={(e) => setForm({ ...form, threshold: e.target.value })}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{L.posX}</label>
                            <input
                                type="number"
                                min="0"
                                max="100"
                                step="1"
                                value={form.x_percent}
                                onChange={(e) => setForm({ ...form, x_percent: e.target.value })}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{L.posY}</label>
                            <input
                                type="number"
                                min="0"
                                max="100"
                                step="1"
                                value={form.y_percent}
                                onChange={(e) => setForm({ ...form, y_percent: e.target.value })}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 items-center">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">{L.camType}</label>
                            <select
                                value={form.cam_type}
                                onChange={(e) => setForm({ ...form, cam_type: e.target.value })}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                            >
                                <option value="lower">{L.typeLower}</option>
                                <option value="upper">{L.typeUpper}</option>
                                <option value="cam360">{L.type360}</option>
                            </select>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-slate-700 pt-4 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={form.use_second_path}
                                onChange={(e) => setForm({ ...form, use_second_path: e.target.checked })}
                                className="rounded border-slate-300"
                            />
                            {L.secondPath}
                        </label>
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">{L.location}</label>
                        <div className="space-y-2">
                            {langs.map((lg) => (
                                <div key={lg} className="flex items-center gap-2">
                                    <span className="w-8 text-[10px] font-bold text-slate-400 uppercase">{lg}</span>
                                    <input
                                        type="text"
                                        value={form.location[lg] || ''}
                                        onChange={(e) => setForm({ ...form, location: { ...form.location, [lg]: e.target.value } })}
                                        className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs"
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 py-2.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50"
                        >
                            {L.cancel}
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex-[2] py-2.5 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 disabled:opacity-50 inline-flex items-center justify-center gap-2"
                        >
                            <IoSaveOutline size={16} />
                            {saving ? L.saving : L.save}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
