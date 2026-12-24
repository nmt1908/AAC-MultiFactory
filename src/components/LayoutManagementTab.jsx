import { useState, useEffect, useCallback } from 'react';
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
} from 'react-icons/io5';
import { currentConfig } from '../config/factoryConfig';

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function formatDateTime(value) {
    if (!value) return '-';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleString();
}

export default function LayoutManagementTab({ userData }) {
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
                setStatus({ type: 'error', message: data.msg || 'Failed to load layouts' });
            }
        } catch (err) {
            setStatus({ type: 'error', message: err.message });
        } finally {
            setLoading(false);
        }
    }, []);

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
            setStatus({ type: 'error', message: 'Chỉ hỗ trợ file ảnh PNG, JPG hoặc WEBP.' });
            return;
        }
        if (file.size > MAX_FILE_BYTES) {
            setStatus({ type: 'error', message: 'Dung lượng file vượt quá 15 MB.' });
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
            setStatus({ type: 'error', message: 'Vui lòng chọn file ảnh layout.' });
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
                setStatus({ type: 'success', message: data.msg || 'Upload layout thành công!' });
                setSelectedFile(null);
                if (previewFileUrl) URL.revokeObjectURL(previewFileUrl);
                setPreviewFileUrl('');
                setNote('');
                await fetchLayouts();
            } else {
                setStatus({ type: 'error', message: data.msg || 'Upload thất bại.' });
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
                setStatus({ type: 'success', message: `Đã kích hoạt ${layout.floor_code} v${layout.version}.` });
                await fetchLayouts();
            } else {
                setStatus({ type: 'error', message: data.msg || 'Không thể kích hoạt phiên bản này.' });
            }
        } catch (err) {
            setStatus({ type: 'error', message: err.message });
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (layout) => {
        if (Number(layout.is_active) === 1) return;
        if (!window.confirm(`Xóa phiên bản ${layout.floor_code} v${layout.version}?`)) return;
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
                setStatus({ type: 'success', message: `Đã xóa ${layout.floor_code} v${layout.version}.` });
                await fetchLayouts();
            } else {
                setStatus({ type: 'error', message: data.msg || 'Không thể xóa phiên bản này.' });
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
            floorOptions.push({ code: l.floor_code, name: l.floor_name });
        }
    }
    const activeFloorCode = seenFloors.has(selectedFloorFilter)
        ? selectedFloorFilter
        : floorOptions[0]?.code || 'main';
    const filteredLayouts = floorOptions.length > 0
        ? layouts.filter((l) => l.floor_code === activeFloorCode)
        : layouts;
    const activeLayout = filteredLayouts.find((l) => Number(l.is_active) === 1) || null;
    const resolveImg = (url) => (url ? `${currentConfig.storageBase}${url}` : '');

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

            {/* Floor Filter Pills (when multiple floors exist) */}
            {floorOptions.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                    {floorOptions.map((f) => {
                        const isSelected = f.code === activeFloorCode;
                        return (
                            <button
                                key={f.code}
                                type="button"
                                onClick={() => {
                                    setSelectedFloorFilter(f.code);
                                    setFloorCode(f.code);
                                    setFloorName(f.name);
                                }}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                                    isSelected
                                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                {f.name} ({f.code})
                            </button>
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
                            <h3 className="font-bold text-slate-900">Layout đang hoạt động</h3>
                        </div>
                        <button
                            onClick={fetchLayouts}
                            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
                            title="Refresh"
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
                                    Active • {activeLayout.floor_code} v{activeLayout.version}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
                                <div>
                                    <span className="text-slate-400 block">Khu vực</span>
                                    <span className="font-semibold text-slate-800">{activeLayout.floor_name}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">Kích thước / Tỷ lệ</span>
                                    <span className="font-semibold text-slate-800">
                                        {activeLayout.width}×{activeLayout.height} ({activeLayout.aspect_ratio})
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">Số camera gắn trên bản đồ</span>
                                    <span className="font-semibold text-slate-800">{activeLayout.camera_count ?? 0}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">Người cập nhật</span>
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
                        <div className="p-8 text-center text-sm text-slate-400">Chưa có layout nào đang kích hoạt.</div>
                    )}
                </div>

                {/* Upload New Version Form */}
                <form onSubmit={handleUpload} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                        <IoCloudUploadOutline size={20} className="text-slate-700" />
                        <h3 className="font-bold text-slate-900">Tải lên phiên bản Layout mới</h3>
                    </div>
                    <div className="p-5 space-y-4 flex-1">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Mã khu vực / tầng</label>
                                <input
                                    type="text"
                                    value={floorCode}
                                    onChange={(e) => setFloorCode(e.target.value)}
                                    placeholder="main"
                                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-slate-400"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Tên khu vực / tầng</label>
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
                            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">File ảnh (PNG / JPG / WEBP, tối đa 15 MB)</label>
                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={handleFileChange}
                                className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-900 file:text-white hover:file:bg-slate-800 cursor-pointer"
                            />
                            {previewFileUrl && (
                                <div className="mt-2 h-28 bg-slate-100 rounded-lg border border-slate-200 overflow-hidden">
                                    <img src={previewFileUrl} alt="Upload preview" className="w-full h-full object-contain" />
                                </div>
                            )}
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Ghi chú thay đổi</label>
                            <input
                                type="text"
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder="VD: Cập nhật mặt bằng xưởng A tháng 12"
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
                                Copy tọa độ camera từ bản Active
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={activateNow}
                                    onChange={(e) => setActivateNow(e.target.checked)}
                                    className="rounded border-slate-300"
                                />
                                Kích hoạt ngay sau khi upload
                            </label>
                        </div>

                        <button
                            type="submit"
                            disabled={uploading || !selectedFile}
                            className="w-full py-2.5 bg-slate-900 text-white rounded-xl font-semibold text-sm hover:bg-slate-800 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                        >
                            <IoCloudUploadOutline size={18} />
                            {uploading ? 'Đang tải lên...' : 'Tải lên phiên bản mới'}
                        </button>
                    </div>
                </form>
            </div>

            {/* Version History Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="font-bold text-slate-900">
                        Lịch sử phiên bản Layout {floorOptions.length > 1 ? `— ${activeFloorCode}` : ''} ({filteredLayouts.length})
                    </h3>
                </div>
                {loading ? (
                    <div className="p-8 text-center text-sm text-slate-400">Đang tải danh sách phiên bản...</div>
                ) : filteredLayouts.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-400">Chưa có phiên bản nào.</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3">Preview</th>
                                    <th className="px-4 py-3">Phiên bản</th>
                                    <th className="px-4 py-3">Khu vực</th>
                                    <th className="px-4 py-3">Ghi chú</th>
                                    <th className="px-4 py-3">Camera</th>
                                    <th className="px-4 py-3">Cập nhật</th>
                                    <th className="px-4 py-3 text-right">Thao tác</th>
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
                                                            ACTIVE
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
                                                        title="Xem trước"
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
                                                                Kích hoạt
                                                            </button>
                                                            <button
                                                                disabled={busyId === item.id}
                                                                onClick={() => handleDelete(item)}
                                                                className="p-2 rounded-lg text-red-500 hover:bg-red-50 disabled:opacity-50 transition-colors"
                                                                title="Xóa mềm phiên bản cũ"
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
                                    {previewModal.width}×{previewModal.height} • {previewModal.note || 'Không có ghi chú'}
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
