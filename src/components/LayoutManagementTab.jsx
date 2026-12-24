import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
    IoCloudUploadOutline,
    IoCheckmarkCircleOutline,
    IoTrashOutline,
    IoEyeOutline,
    IoRefreshOutline,
    IoClose,
    IoLayersOutline,
    IoTimeOutline,
    IoCameraOutline,
    IoEyeOffOutline,
    IoArrowUpOutline,
    IoArrowDownOutline,
    IoPencilOutline,
} from 'react-icons/io5';
import { currentConfig } from '../config/factoryConfig';

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const LABELS = {
    vi: {
        activeTitle: 'Layout đang hoạt động',
        refresh: 'Làm mới',
        activeBadge: 'Đang dùng',
        area: 'Khu vực',
        sizeRatio: 'Kích thước / Tỷ lệ',
        cameraCount: 'Số camera gắn trên bản đồ',
        updatedBy: 'Người cập nhật',
        noActive: 'Chưa có layout nào đang kích hoạt.',
        uploadTitle: 'Tải lên phiên bản Layout mới',
        floorCode: 'Mã khu vực / tầng',
        floorName: 'Tên khu vực / tầng',
        fileLabel: 'File ảnh (PNG / JPG / WEBP, tối đa 15 MB)',
        chooseFile: 'Chọn ảnh',
        noFile: 'Chưa chọn file nào',
        noteLabel: 'Ghi chú thay đổi',
        notePlaceholder: 'VD: Cập nhật mặt bằng xưởng A tháng 12',
        copyCameras: 'Copy tọa độ camera từ bản Active',
        activateNow: 'Kích hoạt ngay sau khi upload',
        uploading: 'Đang tải lên...',
        uploadBtn: 'Tải lên phiên bản mới',
        historyTitle: 'Lịch sử phiên bản Layout',
        loadingHistory: 'Đang tải danh sách phiên bản...',
        emptyHistory: 'Chưa có phiên bản nào.',
        colPreview: 'Xem trước',
        colVersion: 'Phiên bản',
        colArea: 'Khu vực',
        colNote: 'Ghi chú',
        colCamera: 'Camera',
        colUpdated: 'Cập nhật',
        colActions: 'Thao tác',
        activePill: 'ACTIVE',
        preview: 'Xem trước',
        activate: 'Kích hoạt',
        deleteOld: 'Xóa mềm phiên bản cũ',
        noNote: 'Không có ghi chú',
        errFileType: 'Chỉ hỗ trợ file ảnh PNG, JPG hoặc WEBP.',
        errFileSize: 'Dung lượng file vượt quá 15 MB.',
        errNoFile: 'Vui lòng chọn file ảnh layout.',
        errLoad: 'Không thể tải danh sách layout.',
        errUpload: 'Upload thất bại.',
        okUpload: 'Upload layout thành công!',
        okActivate: 'Đã kích hoạt {{floor}} v{{ver}}.',
        errActivate: 'Không thể kích hoạt phiên bản này.',
        confirmDelete: 'Xóa phiên bản {{floor}} v{{ver}}?',
        okDelete: 'Đã xóa {{floor}} v{{ver}}.',
        errDelete: 'Không thể xóa phiên bản này.',
        hiddenBadge: 'Đang ẩn',
        hideFloor: 'Ẩn tầng trên bản đồ',
        showFloor: 'Hiện tầng trên bản đồ',
        renameFloor: 'Đổi tên hiển thị tầng',
        promptRename: 'Nhập tên hiển thị mới cho {{floor}}:',
        moveUp: 'Chuyển lên trước',
        moveDown: 'Chuyển xuống sau',
        okFloorUpdate: 'Đã cập nhật tầng {{floor}}.',
        errFloorUpdate: 'Không thể cập nhật tầng.',
    },
    en: {
        activeTitle: 'Active Layout',
        refresh: 'Refresh',
        activeBadge: 'Active',
        area: 'Area',
        sizeRatio: 'Size / Ratio',
        cameraCount: 'Cameras on map',
        updatedBy: 'Updated by',
        noActive: 'No active layout yet.',
        uploadTitle: 'Upload New Layout Version',
        floorCode: 'Zone / Floor Code',
        floorName: 'Zone / Floor Name',
        fileLabel: 'Image file (PNG / JPG / WEBP, max 15 MB)',
        chooseFile: 'Choose File',
        noFile: 'No file chosen',
        noteLabel: 'Change Note',
        notePlaceholder: 'e.g. Updated Workshop A floor plan',
        copyCameras: 'Copy camera coordinates from Active version',
        activateNow: 'Activate immediately after upload',
        uploading: 'Uploading...',
        uploadBtn: 'Upload New Version',
        historyTitle: 'Layout Version History',
        loadingHistory: 'Loading version history...',
        emptyHistory: 'No versions yet.',
        colPreview: 'Preview',
        colVersion: 'Version',
        colArea: 'Area',
        colNote: 'Note',
        colCamera: 'Cameras',
        colUpdated: 'Updated',
        colActions: 'Actions',
        activePill: 'ACTIVE',
        preview: 'Preview',
        activate: 'Activate',
        deleteOld: 'Delete old version',
        noNote: 'No note',
        errFileType: 'Only PNG, JPG, or WEBP images are allowed.',
        errFileSize: 'File exceeds 15 MB limit.',
        errNoFile: 'Please select a layout image file.',
        errLoad: 'Failed to load layouts.',
        errUpload: 'Upload failed.',
        okUpload: 'Layout uploaded successfully!',
        okActivate: 'Activated {{floor}} v{{ver}}.',
        errActivate: 'Failed to activate this version.',
        confirmDelete: 'Delete version {{floor}} v{{ver}}?',
        okDelete: 'Deleted {{floor}} v{{ver}}.',
        errDelete: 'Failed to delete this version.',
        hiddenBadge: 'Hidden',
        hideFloor: 'Hide floor on map',
        showFloor: 'Show floor on map',
        renameFloor: 'Rename floor',
        promptRename: 'Enter new display name for {{floor}}:',
        moveUp: 'Move up',
        moveDown: 'Move down',
        okFloorUpdate: 'Updated floor {{floor}}.',
        errFloorUpdate: 'Failed to update floor.',
    },
    'zh-TW': {
        activeTitle: '目前啟用的配置圖',
        refresh: '重新整理',
        activeBadge: '啟用中',
        area: '區域',
        sizeRatio: '尺寸 / 比例',
        cameraCount: '地圖上的攝影機數量',
        updatedBy: '更新人員',
        noActive: '尚無啟用中的配置圖。',
        uploadTitle: '上傳新版配置圖',
        floorCode: '區域 / 樓層代碼',
        floorName: '區域 / 樓層名稱',
        fileLabel: '圖片檔案（PNG / JPG / WEBP，上限 15 MB）',
        chooseFile: '選擇檔案',
        noFile: '未選擇檔案',
        noteLabel: '變更說明',
        notePlaceholder: '例：更新 A 區平面配置圖',
        copyCameras: '從目前啟用版本複製攝影機座標',
        activateNow: '上傳後立即啟用',
        uploading: '上傳中...',
        uploadBtn: '上傳新版本',
        historyTitle: '配置圖版本歷史紀錄',
        loadingHistory: '正在載入版本歷史...',
        emptyHistory: '尚無任何版本。',
        colPreview: '預覽',
        colVersion: '版本',
        colArea: '區域',
        colNote: '備註',
        colCamera: '攝影機',
        colUpdated: '更新時間',
        colActions: '操作',
        activePill: '啟用中',
        preview: '預覽',
        activate: '啟用',
        deleteOld: '刪除舊版本',
        noNote: '無備註',
        errFileType: '僅支援 PNG、JPG 或 WEBP 圖片檔案。',
        errFileSize: '檔案大小超過 15 MB 上限。',
        errNoFile: '請選擇配置圖圖片檔案。',
        errLoad: '無法載入配置圖清單。',
        errUpload: '上傳失敗。',
        okUpload: '配置圖上傳成功！',
        okActivate: '已啟用 {{floor}} v{{ver}}。',
        errActivate: '無法啟用此版本。',
        confirmDelete: '確定要刪除 {{floor}} v{{ver}} 嗎？',
        okDelete: '已刪除 {{floor}} v{{ver}}。',
        errDelete: '無法刪除此版本。',
        hiddenBadge: '已隱藏',
        hideFloor: '在地圖上隱藏',
        showFloor: '在地圖上顯示',
        renameFloor: '重新命名區域',
        promptRename: '請輸入 {{floor}} 的新顯示名稱：',
        moveUp: '上移排序',
        moveDown: '下移排序',
        okFloorUpdate: '已更新 {{floor}}。',
        errFloorUpdate: '無法更新區域。',
    },
    km: {
        activeTitle: 'ប្លង់ដែលកំពុងដំណើរការ',
        refresh: 'ផ្ទុកឡើងវិញ',
        activeBadge: 'កំពុងប្រើ',
        area: 'តំបន់',
        sizeRatio: 'ទំហំ / សមាមាត្រ',
        cameraCount: 'ចំនួនកាមេរ៉ាលើផែនទី',
        updatedBy: 'ធ្វើបច្ចុប្បន្នភាពដោយ',
        noActive: 'មិនទាន់មានប្លង់កំពុងដំណើរការទេ។',
        uploadTitle: 'ផ្ទុកឡើងកំណែប្លង់ថ្មី',
        floorCode: 'កូដតំបន់ / ជាន់',
        floorName: 'ឈ្មោះតំបន់ / ជាន់',
        fileLabel: 'រូបភាព (PNG / JPG / WEBP, អតិបរមា 15 MB)',
        chooseFile: 'ជ្រើសរើសរូបភាព',
        noFile: 'មិនទាន់ជ្រើសរើសឯកសារ',
        noteLabel: 'កំណត់ចំណាំការផ្លាស់ប្តូរ',
        notePlaceholder: 'ឧទាហរណ៍៖ ធ្វើបច្ចុប្បន្នភាពប្លង់រោងចក្រ A',
        copyCameras: 'ចម្លងទីតាំងកាមេរ៉ាពីកំណែកំពុងប្រើ',
        activateNow: 'បើកដំណើរការភ្លាមបន្ទាប់ពីផ្ទុកឡើង',
        uploading: 'កំពុងផ្ទុកឡើង...',
        uploadBtn: 'ផ្ទុកឡើងកំណែថ្មី',
        historyTitle: 'ប្រវត្តិកំណែប្លង់',
        loadingHistory: 'កំពុងផ្ទុកបញ្ជីកំណែ...',
        emptyHistory: 'មិនទាន់មានកំណែណាមួយទេ។',
        colPreview: 'មើលជាមុន',
        colVersion: 'កំណែ',
        colArea: 'តំបន់',
        colNote: 'កំណត់ចំណាំ',
        colCamera: 'កាមេរ៉ា',
        colUpdated: 'ធ្វើបច្ចុប្បន្នភាព',
        colActions: 'សកម្មភាព',
        activePill: 'កំពុងប្រើ',
        preview: 'មើលជាមុន',
        activate: 'បើកដំណើរការ',
        deleteOld: 'លុបកំណែចាស់',
        noNote: 'គ្មានកំណត់ចំណាំ',
        errFileType: 'អនុញ្ញាតតែរូបភាព PNG, JPG ឬ WEBP ប៉ុណ្ណោះ។',
        errFileSize: 'ទំហំឯកសារលើសពី 15 MB។',
        errNoFile: 'សូមជ្រើសរើសរូបភាពប្លង់។',
        errLoad: 'មិនអាចផ្ទុកបញ្ជីប្លង់បានទេ។',
        errUpload: 'ការផ្ទុកឡើងបានបរាជ័យ។',
        okUpload: 'បានផ្ទុកឡើងប្លង់ដោយជោគជ័យ!',
        okActivate: 'បានបើកដំណើរការ {{floor}} v{{ver}}។',
        errActivate: 'មិនអាចបើកដំណើរការកំណែនេះបានទេ។',
        confirmDelete: 'តើអ្នកចង់លុបកំណែ {{floor}} v{{ver}} មែនទេ?',
        okDelete: 'បានលុប {{floor}} v{{ver}}។',
        errDelete: 'មិនអាចលុបកំណែនេះបានទេ។',
        hiddenBadge: 'បានលាក់',
        hideFloor: 'លាក់លើផែនទី',
        showFloor: 'បង្ហាញលើផែនទី',
        renameFloor: 'ប្តូរឈ្មោះតំបន់',
        promptRename: 'បញ្ចូលឈ្មោះបង្ហាញថ្មីសម្រាប់ {{floor}}៖',
        moveUp: 'រំកិលឡើង',
        moveDown: 'រំកិលចុះ',
        okFloorUpdate: 'បានធ្វើបច្ចុប្បន្នភាព {{floor}}។',
        errFloorUpdate: 'មិនអាចធ្វើបច្ចុប្បន្នភាពតំបន់បានទេ។',
    },
};

function getLabels(lang) {
    if (!lang) return LABELS.vi;
    if (lang === 'zh-TW' || lang.startsWith('zh')) return LABELS['zh-TW'];
    if (lang.startsWith('km')) return LABELS.km;
    if (lang.startsWith('en')) return LABELS.en;
    return LABELS.vi;
}

function fmt(tpl, vars) {
    return Object.entries(vars).reduce((acc, [k, v]) => acc.replaceAll(`{{${k}}}`, v), tpl);
}

function formatDateTime(value) {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleString();
}

export default function LayoutManagementTab({ userData }) {
    const { i18n } = useTranslation('common');
    const L = getLabels(i18n.language);

    const [layouts, setLayouts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const [status, setStatus] = useState({ type: '', message: '' });

    const [floorCode, setFloorCode] = useState('main');
    const [floorName, setFloorName] = useState('Main Layout');
    const [selectedFloorFilter, setSelectedFloorFilter] = useState('main');
    const [note, setNote] = useState('');
    const [copyCameras, setCopyCameras] = useState(true);
    const [activateNow, setActivateNow] = useState(true);
    const [selectedFile, setSelectedFile] = useState(null);
    const [previewFileUrl, setPreviewFileUrl] = useState('');
    const [previewModal, setPreviewModal] = useState(null);

    const fetchLayouts = useCallback(async () => {
        if (!currentConfig.apiBase) {
            setLayouts([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(`${currentConfig.apiBase}/layouts`);
            const data = await res.json();
            if (data.ret_code === 0 && Array.isArray(data.data)) {
                setLayouts(data.data);
            } else {
                setStatus({ type: 'error', message: data.msg || L.errLoad });
            }
        } catch (err) {
            setStatus({ type: 'error', message: err.message });
        } finally {
            setLoading(false);
        }
    }, [L.errLoad]);

    useEffect(() => {
        fetchLayouts();
    }, [fetchLayouts]);

    useEffect(() => {
        return () => {
            if (previewFileUrl) URL.revokeObjectURL(previewFileUrl);
        };
    }, [previewFileUrl]);

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!ALLOWED_TYPES.includes(file.type)) {
            setStatus({ type: 'error', message: L.errFileType });
            return;
        }
        if (file.size > MAX_FILE_BYTES) {
            setStatus({ type: 'error', message: L.errFileSize });
            return;
        }
        if (previewFileUrl) URL.revokeObjectURL(previewFileUrl);
        setSelectedFile(file);
        setPreviewFileUrl(URL.createObjectURL(file));
        setStatus({ type: '', message: '' });
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!selectedFile) {
            setStatus({ type: 'error', message: L.errNoFile });
            return;
        }
        setUploading(true);
        setStatus({ type: '', message: '' });
        try {
            const form = new FormData();
            form.append('file', selectedFile);
            form.append('floor_code', floorCode.trim() || 'main');
            form.append('floor_name', floorName.trim() || 'Main Layout');
            form.append('note', note.trim());
            form.append('uploaded_by', userData?.username || userData?.name || 'admin');
            form.append('copy_cameras', copyCameras ? 'true' : 'false');
            form.append('activate', activateNow ? 'true' : 'false');

            const res = await fetch(`${currentConfig.apiBase}/layouts/upload`, {
                method: 'POST',
                body: form,
            });
            const data = await res.json();
            if (data.ret_code === 0) {
                setStatus({ type: 'success', message: L.okUpload });
                setSelectedFile(null);
                if (previewFileUrl) URL.revokeObjectURL(previewFileUrl);
                setPreviewFileUrl('');
                setNote('');
                await fetchLayouts();
            } else {
                setStatus({ type: 'error', message: data.msg || L.errUpload });
            }
        } catch (err) {
            setStatus({ type: 'error', message: err.message });
        } finally {
            setUploading(false);
        }
    };

    const handleActivate = async (layout) => {
        setBusyId(layout.id);
        setStatus({ type: '', message: '' });
        try {
            const res = await fetch(`${currentConfig.apiBase}/layouts/activate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: layout.id }),
            });
            const data = await res.json();
            if (data.ret_code === 0) {
                setStatus({
                    type: 'success',
                    message: fmt(L.okActivate, { floor: layout.floor_code, ver: layout.version }),
                });
                await fetchLayouts();
            } else {
                setStatus({ type: 'error', message: data.msg || L.errActivate });
            }
        } catch (err) {
            setStatus({ type: 'error', message: err.message });
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (layout) => {
        if (Number(layout.is_active) === 1) return;
        if (!window.confirm(fmt(L.confirmDelete, { floor: layout.floor_code, ver: layout.version }))) return;
        setBusyId(layout.id);
        setStatus({ type: '', message: '' });
        try {
            const res = await fetch(`${currentConfig.apiBase}/layouts/delete`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: layout.id }),
            });
            const data = await res.json();
            if (data.ret_code === 0) {
                setStatus({
                    type: 'success',
                    message: fmt(L.okDelete, { floor: layout.floor_code, ver: layout.version }),
                });
                await fetchLayouts();
            } else {
                setStatus({ type: 'error', message: data.msg || L.errDelete });
            }
        } catch (err) {
            setStatus({ type: 'error', message: err.message });
        } finally {
            setBusyId(null);
        }
    };

    const floorOptions = [];
    const seenFloors = new Set();
    for (const l of layouts) {
        if (!seenFloors.has(l.floor_code)) {
            seenFloors.add(l.floor_code);
            floorOptions.push({
                code: l.floor_code,
                name: l.floor_name,
                is_hidden: Number(l.is_hidden || 0),
                sort_order: Number(l.sort_order ?? 0),
            });
        }
    }
    floorOptions.sort((a, b) => a.sort_order - b.sort_order || a.code.localeCompare(b.code));
    const activeFloorCode = seenFloors.has(selectedFloorFilter)
        ? selectedFloorFilter
        : floorOptions[0]?.code || 'main';
    const filteredLayouts = floorOptions.length > 0
        ? layouts.filter((l) => l.floor_code === activeFloorCode)
        : layouts;
    const activeLayout = filteredLayouts.find((l) => Number(l.is_active) === 1) || null;
    const resolveImg = (url) => (url ? `${currentConfig.storageBase}${url}` : '');

    const updateFloorMeta = async (fc, payload) => {
        setStatus({ type: '', message: '' });
        try {
            const res = await fetch(`${currentConfig.apiBase}/layouts/floor/update`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ floor_code: fc, ...payload }),
            });
            const data = await res.json();
            if (data.ret_code === 0) {
                setStatus({ type: 'success', message: fmt(L.okFloorUpdate, { floor: fc }) });
                await fetchLayouts();
            } else {
                setStatus({ type: 'error', message: data.msg || L.errFloorUpdate });
            }
        } catch (err) {
            setStatus({ type: 'error', message: err.message });
        }
    };

    const handleMoveFloor = async (idx, dir) => {
        const swapIdx = idx + dir;
        if (swapIdx < 0 || swapIdx >= floorOptions.length) return;
        const a = floorOptions[idx];
        const b = floorOptions[swapIdx];
        await updateFloorMeta(a.code, { sort_order: swapIdx });
        await updateFloorMeta(b.code, { sort_order: idx });
    };

    return (
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/60 space-y-6">
            {/* Status Banner */}
            {status.message && (
                <div
                    className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between ${
                        status.type === 'error'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                >
                    <span>{status.message}</span>
                    <button onClick={() => setStatus({ type: '', message: '' })} className="p-1 hover:opacity-75">
                        <IoClose size={18} />
                    </button>
                </div>
            )}

            {/* Floor Management Bar (switch, hide/show, rename, reorder) */}
            {floorOptions.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3 flex flex-wrap items-center gap-2">
                    {floorOptions.map((f, idx) => {
                        const isSelected = f.code === activeFloorCode;
                        const isHidden = f.is_hidden === 1;
                        return (
                            <div
                                key={f.code}
                                className={`flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full border transition-all ${
                                    isSelected
                                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                                        : 'bg-slate-50 text-slate-700 border-slate-200'
                                } ${isHidden ? 'opacity-60' : ''}`}
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedFloorFilter(f.code);
                                        setFloorCode(f.code);
                                        setFloorName(f.name);
                                    }}
                                    className="text-xs font-bold flex items-center gap-1.5 pr-1"
                                >
                                    <span>{f.name}</span>
                                    <span className={`text-[10px] font-mono ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                                        ({f.code})
                                    </span>
                                    {isHidden && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold">
                                            {L.hiddenBadge}
                                        </span>
                                    )}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const nextName = window.prompt(fmt(L.promptRename, { floor: f.code }), f.name);
                                        if (nextName && nextName.trim()) {
                                            updateFloorMeta(f.code, { floor_name: nextName.trim() });
                                        }
                                    }}
                                    className={`p-1 rounded-full ${isSelected ? 'hover:bg-white/15' : 'hover:bg-slate-200'}`}
                                    title={L.renameFloor}
                                >
                                    <IoPencilOutline size={13} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => updateFloorMeta(f.code, { is_hidden: isHidden ? 0 : 1 })}
                                    className={`p-1 rounded-full ${isSelected ? 'hover:bg-white/15' : 'hover:bg-slate-200'}`}
                                    title={isHidden ? L.showFloor : L.hideFloor}
                                >
                                    {isHidden ? <IoEyeOffOutline size={14} /> : <IoEyeOutline size={14} />}
                                </button>
                                {floorOptions.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            disabled={idx === 0}
                                            onClick={() => handleMoveFloor(idx, -1)}
                                            className={`p-1 rounded-full disabled:opacity-30 ${isSelected ? 'hover:bg-white/15' : 'hover:bg-slate-200'}`}
                                            title={L.moveUp}
                                        >
                                            <IoArrowUpOutline size={13} />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={idx === floorOptions.length - 1}
                                            onClick={() => handleMoveFloor(idx, 1)}
                                            className={`p-1 rounded-full disabled:opacity-30 ${isSelected ? 'hover:bg-white/15' : 'hover:bg-slate-200'}`}
                                            title={L.moveDown}
                                        >
                                            <IoArrowDownOutline size={13} />
                                        </button>
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Top Grid: Active Layout + Upload Form */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Active Layout Card */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <IoLayersOutline size={20} className="text-emerald-600" />
                            <h3 className="font-bold text-slate-900">{L.activeTitle}</h3>
                        </div>
                        <button
                            onClick={fetchLayouts}
                            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
                            title={L.refresh}
                        >
                            <IoRefreshOutline size={18} />
                        </button>
                    </div>
                    {activeLayout ? (
                        <div className="p-5 space-y-4 flex-1 flex flex-col">
                            <div
                                className="relative w-full h-52 bg-slate-100 rounded-xl overflow-hidden border border-slate-200 cursor-pointer group"
                                onClick={() => setPreviewModal(activeLayout)}
                            >
                                <img
                                    src={resolveImg(activeLayout.image_url)}
                                    alt={`Active v${activeLayout.version}`}
                                    className="w-full h-full object-contain"
                                />
                                <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold shadow">
                                    {L.activeBadge} • {activeLayout.floor_code} v{activeLayout.version}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
                                <div>
                                    <span className="text-slate-400 block">{L.area}</span>
                                    <span className="font-semibold text-slate-800">{activeLayout.floor_name}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">{L.sizeRatio}</span>
                                    <span className="font-semibold text-slate-800">
                                        {activeLayout.width}×{activeLayout.height} ({activeLayout.aspect_ratio})
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">{L.cameraCount}</span>
                                    <span className="font-semibold text-slate-800">{activeLayout.camera_count ?? 0}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">{L.updatedBy}</span>
                                    <span className="font-semibold text-slate-800">{activeLayout.uploaded_by || 'admin'}</span>
                                </div>
                            </div>
                            {activeLayout.note && (
                                <p className="text-xs text-slate-500 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                                    {activeLayout.note}
                                </p>
                            )}
                        </div>
                    ) : (
                        <div className="p-8 text-center text-sm text-slate-400">{L.noActive}</div>
                    )}
                </div>

                {/* Upload New Version Form */}
                <form onSubmit={handleUpload} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                        <IoCloudUploadOutline size={20} className="text-slate-700" />
                        <h3 className="font-bold text-slate-900">{L.uploadTitle}</h3>
                    </div>
                    <div className="p-5 space-y-4 flex-1">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">{L.floorCode}</label>
                                <input
                                    type="text"
                                    value={floorCode}
                                    onChange={(e) => setFloorCode(e.target.value)}
                                    placeholder="main"
                                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-slate-400"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">{L.floorName}</label>
                                <input
                                    type="text"
                                    value={floorName}
                                    onChange={(e) => setFloorName(e.target.value)}
                                    placeholder="Main Layout"
                                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-slate-400"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">{L.fileLabel}</label>
                            <div className="flex items-center gap-3">
                                <label className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer transition-colors shrink-0">
                                    {L.chooseFile}
                                    <input
                                        type="file"
                                        accept="image/png,image/jpeg,image/webp"
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />
                                </label>
                                <span className="text-xs text-slate-500 truncate">
                                    {selectedFile ? selectedFile.name : L.noFile}
                                </span>
                            </div>
                            {previewFileUrl && (
                                <div className="mt-2 h-28 bg-slate-100 rounded-lg border border-slate-200 overflow-hidden">
                                    <img src={previewFileUrl} alt="Upload preview" className="w-full h-full object-contain" />
                                </div>
                            )}
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">{L.noteLabel}</label>
                            <input
                                type="text"
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder={L.notePlaceholder}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-slate-400"
                            />
                        </div>

                        <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={copyCameras}
                                    onChange={(e) => setCopyCameras(e.target.checked)}
                                    className="rounded border-slate-300"
                                />
                                {L.copyCameras}
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={activateNow}
                                    onChange={(e) => setActivateNow(e.target.checked)}
                                    className="rounded border-slate-300"
                                />
                                {L.activateNow}
                            </label>
                        </div>

                        <button
                            type="submit"
                            disabled={uploading || !selectedFile}
                            className="w-full py-2.5 bg-slate-900 text-white rounded-xl font-semibold text-sm hover:bg-slate-800 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                        >
                            <IoCloudUploadOutline size={18} />
                            {uploading ? L.uploading : L.uploadBtn}
                        </button>
                    </div>
                </form>
            </div>

            {/* Version History Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="font-bold text-slate-900">
                        {L.historyTitle} {floorOptions.length > 1 ? `— ${activeFloorCode}` : ''} ({filteredLayouts.length})
                    </h3>
                </div>
                {loading ? (
                    <div className="p-8 text-center text-sm text-slate-400">{L.loadingHistory}</div>
                ) : filteredLayouts.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-400">{L.emptyHistory}</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3">{L.colPreview}</th>
                                    <th className="px-4 py-3">{L.colVersion}</th>
                                    <th className="px-4 py-3">{L.colArea}</th>
                                    <th className="px-4 py-3">{L.colNote}</th>
                                    <th className="px-4 py-3">{L.colCamera}</th>
                                    <th className="px-4 py-3">{L.colUpdated}</th>
                                    <th className="px-4 py-3 text-right">{L.colActions}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredLayouts.map((item) => {
                                    const isActive = Number(item.is_active) === 1;
                                    return (
                                        <tr key={item.id} className={isActive ? 'bg-emerald-50/40' : 'hover:bg-slate-50'}>
                                            <td className="px-4 py-3">
                                                <img
                                                    src={resolveImg(item.image_url)}
                                                    alt={`v${item.version}`}
                                                    className="w-20 h-12 object-cover rounded-lg border border-slate-200 cursor-pointer"
                                                    onClick={() => setPreviewModal(item)}
                                                />
                                            </td>
                                            <td className="px-4 py-3 font-bold text-slate-900">
                                                <div className="flex items-center gap-2">
                                                    <span>v{item.version}</span>
                                                    {isActive && (
                                                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-600 text-white">
                                                            {L.activePill}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] font-normal text-slate-400">
                                                    {item.width}×{item.height}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="font-medium text-slate-800">{item.floor_name}</div>
                                                <div className="text-xs text-slate-400 font-mono">{item.floor_code}</div>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">
                                                {item.note || '-'}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-700">
                                                <span className="inline-flex items-center gap-1">
                                                    <IoCameraOutline size={14} /> {item.camera_count ?? 0}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-500">
                                                <div>{item.uploaded_by || 'admin'}</div>
                                                <div className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                                    <IoTimeOutline size={12} /> {formatDateTime(item.created_at)}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => setPreviewModal(item)}
                                                        className="p-2 rounded-lg text-slate-600 hover:bg-slate-200/70 transition-colors"
                                                        title={L.preview}
                                                    >
                                                        <IoEyeOutline size={18} />
                                                    </button>
                                                    {!isActive && (
                                                        <>
                                                            <button
                                                                disabled={busyId === item.id}
                                                                onClick={() => handleActivate(item)}
                                                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 inline-flex items-center gap-1"
                                                            >
                                                                <IoCheckmarkCircleOutline size={15} />
                                                                {L.activate}
                                                            </button>
                                                            <button
                                                                disabled={busyId === item.id}
                                                                onClick={() => handleDelete(item)}
                                                                className="p-2 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-50 transition-colors"
                                                                title={L.deleteOld}
                                                            >
                                                                <IoTrashOutline size={17} />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Preview Modal */}
            {previewModal && (
                <div
                    className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setPreviewModal(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
                            <div>
                                <h4 className="font-bold text-slate-900">
                                    {previewModal.floor_name} ({previewModal.floor_code}) — v{previewModal.version}
                                </h4>
                                <p className="text-xs text-slate-500">
                                    {previewModal.width}×{previewModal.height} • {previewModal.note || L.noNote}
                                </p>
                            </div>
                            <button onClick={() => setPreviewModal(null)} className="p-2 hover:bg-slate-100 rounded-full text-slate-500">
                                <IoClose size={22} />
                            </button>
                        </div>
                        <div className="p-4 bg-slate-100 flex-1 overflow-auto flex items-center justify-center">
                            <img
                                src={resolveImg(previewModal.image_url)}
                                alt={`Preview v${previewModal.version}`}
                                className="max-w-full max-h-[75vh] object-contain rounded-lg shadow"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
