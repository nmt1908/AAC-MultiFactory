import React, { useState, useEffect } from 'react';
import { 
    IoClose, 
    IoDocumentTextOutline, 
    IoPersonOutline, 
    IoChatbubblesOutline, 
    IoShieldCheckmarkOutline, 
    IoCheckmarkCircleOutline, 
    IoChevronDownOutline, 
    IoCloudUploadOutline, 
    IoHourglassOutline,
    IoCheckmarkCircle,
    IoSearch,
    IoCloseCircle
} from 'react-icons/io5';
import { useTranslation } from 'react-i18next';
import { currentConfig } from '../config/factoryConfig';

export default function IncidentEditModal({ isOpen, onClose, incident, onSave, userData }) {
    const { t } = useTranslation();
    const [formData, setFormData] = useState({
        violator_empno: '',
        violator_name: '',
        violator_dept: '',
        field_guard_confirm: '',
        guard_name: '',
        corrective_action: '',
        incident_notes: '',
        dept_confirm: 0,
        ansp_confirm: 0,
        incident_status: 'pending',
        attachment_url: ''
    });
    const [isSaving, setIsSaving] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [isSearchingEmp, setIsSearchingEmp] = useState(false);
    const [empSuggestions, setEmpSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [isSearchingGuard, setIsSearchingGuard] = useState(false);
    const [guardSuggestions, setGuardSuggestions] = useState([]);
    const [showGuardSuggestions, setShowGuardSuggestions] = useState(false);
    
    // History State
    const [historyLogs, setHistoryLogs] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(false);

    useEffect(() => {
        if (isOpen && incident) {
            setFormData({
                id: incident.id,
                field_guard_confirm: incident.field_guard_confirm || '',
                guard_name: incident.field_guard_confirm_name || '',
                violator_empno: incident.violator_empno || '',
                violator_name: incident.violator_name || '',
                violator_dept: incident.violator_dept || '',
                corrective_action: incident.corrective_action || '',
                dept_confirm: incident.dept_confirm ? 1 : 0,
                ansp_confirm: incident.ansp_confirm ? 1 : 0,
                incident_status: incident.incident_status || 'pending',
                incident_notes: incident.incident_notes || '',
                attachment_url: incident.attachment_url || '',
            });
            fetchHistory(incident.id);
        }
    }, [isOpen, incident]);

    const fetchHistory = async (id) => {
        setLoadingHistory(true);
        try {
            const res = await fetch(`${currentConfig.apiBase}/getIncidentHistory`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ incident_id: id })
            });
            const data = await res.json();
            if (data.ret_code === 0) {
                setHistoryLogs(data.data || []);
            }
        } catch (error) {
            console.error('Error fetching history:', error);
        } finally {
            setLoadingHistory(false);
        }
    };

    if (!isOpen || !incident) return null;

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        
        setFormData(prev => {
            const nextState = {
                ...prev,
                [name]: type === 'checkbox' ? (checked ? 1 : 0) : value
            };

            // Tự động chuyển trạng thái dựa trên việc duyệt
            if (name === 'dept_confirm' || name === 'ansp_confirm') {
                if (nextState.ansp_confirm === 1) {
                    nextState.incident_status = 'resolved';
                } else if (nextState.ansp_confirm === -1) {
                    nextState.incident_status = 'rejected';
                } else if (nextState.dept_confirm === 1) {
                    nextState.incident_status = 'processing';
                } else {
                    nextState.incident_status = 'pending';
                }
            }

            return nextState;
        });

        if (name === 'violator_empno') {
            if (value.length >= 2) {
                searchEmployee(value);
            } else {
                setEmpSuggestions([]);
                setShowSuggestions(false);
            }
        } else if (name === 'field_guard_confirm') {
            if (value.length >= 2) {
                searchGuard(value);
            } else {
                setGuardSuggestions([]);
                setShowGuardSuggestions(false);
                setFormData(prev => ({...prev, guard_name: ''}));
            }
        }
    };

    const searchEmployee = async (empno) => {
        const targetEmpno = empno || formData.violator_empno;
        if (!targetEmpno) return;
        
        setIsSearchingEmp(true);
        try {
            const res = await fetch(`${currentConfig.apiBase}/getEmployeeInfo`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ empno: targetEmpno })
            });
            const data = await res.json();
            if (data.ret_code === 0 && data.employees && data.employees.length > 0) {
                setEmpSuggestions(data.employees);
                setShowSuggestions(true);
            } else {
                setEmpSuggestions([]);
                setShowSuggestions(false);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSearchingEmp(false);
        }
    };

    const handleSelectEmployee = (emp) => {
        setFormData(prev => ({
            ...prev,
            violator_empno: emp.EMPNO,
            violator_name: emp.NAME_S,
            violator_dept: emp.DEPT_NO
        }));
        setEmpSuggestions([]);
        setShowSuggestions(false);
    };

    const searchGuard = async (empno) => {
        const targetEmpno = empno || formData.field_guard_confirm;
        if (!targetEmpno) return;
        
        setIsSearchingGuard(true);
        try {
            const res = await fetch(`${currentConfig.apiBase}/getEmployeeInfo`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ empno: targetEmpno })
            });
            const data = await res.json();
            if (data.ret_code === 0 && data.employees && data.employees.length > 0) {
                setGuardSuggestions(data.employees);
                setShowGuardSuggestions(true);
            } else {
                setGuardSuggestions([]);
                setShowGuardSuggestions(false);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsSearchingGuard(false);
        }
    };

    const handleSelectGuard = (emp) => {
        setFormData(prev => ({
            ...prev,
            field_guard_confirm: emp.EMPNO,
            guard_name: emp.NAME_S
        }));
        setGuardSuggestions([]);
        setShowGuardSuggestions(false);
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const uploadData = new FormData();
        uploadData.append('file', file);

        setIsUploading(true);
        try {
            const res = await fetch(`${currentConfig.apiBase}/uploadIncidentAttachment`, {
                method: 'POST',
                body: uploadData
            });
            const data = await res.json();
            if (data.ret_code === 0) {
                setFormData(prev => ({ ...prev, attachment_url: data.url }));
            } else {
                alert(t('incidentEditModal.uploadError') + data.msg);
            }
        } catch (error) {
            console.error(error);
            alert(t('incidentEditModal.uploadFailed'));
        } finally {
            setIsUploading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            const dataToSave = { 
                ...formData,
                action_by: userData?.empno || 'Unknown' 
            };

            const res = await fetch(`${currentConfig.apiBase}/updateIncidentExplanation`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dataToSave)
            });
            const data = await res.json();
            if (data.ret_code === 0) {
                onSave();
                onClose();
            } else {
                alert(t('incidentEditModal.error') + data.msg);
            }
        } catch (error) {
            console.error(error);
            alert(t('incidentEditModal.connectionError'));
        } finally {
            setIsSaving(false);
        }
    };

    const toggleStatus = () => {
        setFormData(prev => {
            const statusMap = {
                'pending': 'processing',
                'processing': 'resolved',
                'resolved': 'rejected',
                'rejected': 'pending'
            };
            return {
                ...prev,
                incident_status: statusMap[prev.incident_status] || 'pending'
            };
        });
    };

    const handleAnspConfirm = (val) => {
        if (userData?.role !== 'admin' && userData?.role !== 'product_security') return;
        
        setFormData(prev => {
            const nextState = { ...prev, ansp_confirm: val };
            if (val === 1) {
                nextState.incident_status = 'resolved';
            } else if (val === -1) {
                nextState.incident_status = 'rejected';
            } else if (nextState.dept_confirm === 1) {
                nextState.incident_status = 'processing';
            } else {
                nextState.incident_status = 'pending';
            }
            return nextState;
        });
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4" onClick={onClose}>
            <div className="bg-slate-50 rounded-2xl shadow-2xl w-full max-w-[96vw] xl:max-w-[1600px] 2xl:max-w-[1800px] max-h-[96vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 font-sans" onClick={(e) => e.stopPropagation()}>
                
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-3 bg-white border-b border-slate-200 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="bg-blue-50 text-blue-600 p-2 rounded-xl">
                            <IoDocumentTextOutline size={20} />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-800">{t('incidentEditModal.title')}</h2>
                            <p className="text-[14px] text-slate-500 mt-0.5">{t('incidentEditModal.incidentCode')}: #{incident.id} - {incident.camera_code}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 transition-colors">
                        <IoClose size={24} />
                    </button>
                </div>
                
                {/* Body */}
                <div className="flex-1 overflow-y-auto p-4 md:p-5 scrollbar-thin scrollbar-thumb-slate-300 flex flex-col lg:flex-row gap-5">
                    
                    {/* Left Column: Form */}
                    <form id="incident-form" onSubmit={handleSubmit} className="flex-1 flex flex-col gap-4 min-w-0">
                        
                        {/* SECTION: Thông tin vi phạm */}
                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 shrink-0">
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                    <IoPersonOutline className="text-blue-500" size={18} />
                                    <h3 className="font-bold text-slate-800 text-[16px]">{t('incidentEditModal.violatorInfoTitle')}</h3>
                                    <span className="text-[14px] text-slate-400 ml-2 font-normal hidden sm:inline">{t('incidentEditModal.violatorInfoDesc')}</span>
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4">
                                {/* BV xác nhận - Code */}
                                <div className="relative">
                                    <label className="block text-[15px] font-medium text-slate-700 mb-1">{t('incidentEditModal.guardConfirm')} <span className="text-red-500">*</span></label>
                                    <div className="relative">
                                        <input 
                                            type="text" name="field_guard_confirm" value={formData.field_guard_confirm || ''} 
                                            onChange={handleChange}
                                            onFocus={() => { if(guardSuggestions.length > 0) setShowGuardSuggestions(true); }}
                                            onBlur={() => setTimeout(() => setShowGuardSuggestions(false), 200)}
                                            maxLength={10}
                                            className="w-full bg-white border border-slate-200 rounded-lg pl-3 pr-10 py-2 text-[15px] focus:outline-none focus:border-blue-400 transition-colors" 
                                            placeholder={t('incidentEditModal.empCodePlaceholder')}
                                        />
                                        <div className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400">
                                            {isSearchingGuard ? <span className="loading loading-spinner loading-xs text-blue-500"></span> : <IoSearch size={18} />}
                                        </div>
                                    </div>
                                    
                                    {/* Dropdown gợi ý Guard */}
                                    {showGuardSuggestions && guardSuggestions.length > 0 && (
                                        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                            {guardSuggestions.map((emp, idx) => (
                                                <div 
                                                    key={idx} 
                                                    onClick={() => handleSelectGuard(emp)}
                                                    className="px-3 py-2 hover:bg-blue-50 cursor-pointer border-b border-slate-100 last:border-0"
                                                >
                                                    <p className="text-[15px] font-bold text-slate-800">{emp.EMPNO}</p>
                                                    <p className="text-[13px] text-slate-500">{emp.NAME_S} - {emp.DEPT_NO}</p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* BV xác nhận - Họ tên */}
                                <div>
                                    <label className="block text-[15px] font-medium text-slate-700 mb-1">{t('incidentEditModal.fullName')} <span className="text-red-500">*</span></label>
                                    <div className="relative">
                                        <input 
                                            type="text" name="guard_name" value={formData.guard_name || ''} readOnly
                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[15px] text-slate-600 focus:outline-none cursor-not-allowed transition-colors" 
                                            placeholder={t('incidentEditModal.autoFill')}
                                        />
                                    </div>
                                </div>

                                <div className="md:col-span-1 hidden md:block"></div> {/* Spacer */}

                                {/* Mã số thẻ */}
                                <div className="relative">
                                    <label className="block text-[15px] font-medium text-slate-700 mb-1">{t('incidentEditModal.empCode')} <span className="text-red-500">*</span></label>
                                    <div className="relative">
                                        <input 
                                            type="text" name="violator_empno" value={formData.violator_empno || ''} 
                                            onChange={handleChange}
                                            onFocus={() => { if(empSuggestions.length > 0) setShowSuggestions(true); }}
                                            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                                            maxLength={10}
                                            className="w-full bg-white border border-slate-200 rounded-lg pl-3 pr-10 py-2 text-[15px] focus:outline-none focus:border-blue-400 transition-colors" 
                                            placeholder={t('incidentEditModal.empCodePlaceholder')}
                                        />
                                        <div className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400">
                                            {isSearchingEmp ? <span className="loading loading-spinner loading-xs text-blue-500"></span> : <IoSearch size={18} />}
                                        </div>
                                    </div>
                                    
                                    {/* Dropdown gợi ý */}
                                    {showSuggestions && empSuggestions.length > 0 && (
                                        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                            {empSuggestions.map((emp, idx) => (
                                                <div 
                                                    key={idx} 
                                                    onClick={() => handleSelectEmployee(emp)}
                                                    className="px-3 py-2 hover:bg-blue-50 cursor-pointer border-b border-slate-100 last:border-0"
                                                >
                                                    <p className="text-[15px] font-bold text-slate-800">{emp.EMPNO}</p>
                                                    <p className="text-[13px] text-slate-500">{emp.NAME_S} - {emp.DEPT_NO}</p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                
                                {/* Họ tên */}
                                <div>
                                    <label className="block text-[15px] font-medium text-slate-700 mb-1">{t('incidentEditModal.fullName')} <span className="text-red-500">*</span></label>
                                    <div className="relative">
                                        <input 
                                            type="text" name="violator_name" value={formData.violator_name || ''} readOnly
                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[15px] text-slate-600 focus:outline-none cursor-not-allowed transition-colors" 
                                            placeholder={t('incidentEditModal.autoFill')}
                                        />
                                    </div>
                                </div>
                                
                                {/* Bộ phận */}
                                <div>
                                    <label className="block text-[15px] font-medium text-slate-700 mb-1">{t('incidentEditModal.department')} <span className="text-red-500">*</span></label>
                                    <div className="relative">
                                        <input 
                                            type="text" name="violator_dept" value={formData.violator_dept || ''} readOnly
                                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[15px] text-slate-600 focus:outline-none cursor-not-allowed transition-colors" 
                                            placeholder={t('incidentEditModal.autoFill')}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        {/* SECTION: 2 Cột dưới */}
                        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-0">
                            
                            {/* Khắc phục & Đính kèm */}
                            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col h-full overflow-hidden">
                                <div className="flex items-center gap-2 mb-3 shrink-0">
                                    <IoChatbubblesOutline className="text-orange-500" size={18} />
                                    <h3 className="font-bold text-slate-800 text-[16px]">{t('incidentEditModal.actionTitle')}</h3>
                                    <span className="text-[14px] text-slate-400 ml-2 font-normal hidden sm:inline">{t('incidentEditModal.actionDesc')}</span>
                                </div>
                                
                                <div className="flex-1 flex flex-col gap-4 min-h-0">
                                    <div className="flex-1 flex flex-col min-h-0">
                                        <label className="block text-[15px] font-medium text-slate-700 mb-1 shrink-0">{t('incidentEditModal.correctiveAction')} <span className="text-red-500">*</span></label>
                                        <div className="relative flex-1 flex flex-col">
                                            <textarea 
                                                name="corrective_action" value={formData.corrective_action || ''} onChange={handleChange} maxLength={2000}
                                                className="w-full flex-1 min-h-[80px] bg-white border border-slate-200 rounded-lg px-3 py-2 text-[15px] focus:outline-none focus:border-blue-400 resize-none text-slate-700"
                                                placeholder={t('incidentEditModal.actionPlaceholder')}
                                            ></textarea>
                                            <div className="absolute bottom-2 right-3 bg-white/80 px-1"><span className="text-[13px] text-slate-400">{formData.corrective_action?.length || 0}/2000</span></div>
                                        </div>
                                    </div>
                                    
                                    <div className="shrink-0">
                                        <label className="block text-[15px] font-medium text-slate-700 mb-1">{t('incidentEditModal.attachDoc')}</label>
                                        <div className="border border-dashed border-blue-300 bg-blue-50/30 rounded-lg p-4 flex flex-col items-center justify-center text-center transition-all hover:bg-blue-50/60 relative">
                                            <input type="file" id="incident-file-upload" onChange={handleFileUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-0" />
                                            
                                            {isUploading ? (
                                                <div className="flex items-center gap-2 text-blue-600 relative z-10">
                                                    <span className="loading loading-spinner loading-sm"></span>
                                                    <span className="font-medium text-[15px]">{t('incidentEditModal.uploading')}</span>
                                                </div>
                                            ) : formData.attachment_url ? (
                                                <div className="flex flex-col items-center gap-1 relative z-10">
                                                    <div className="flex items-center gap-1.5 text-green-600 font-medium text-[15px]">
                                                        <IoCheckmarkCircle size={18} />
                                                        <span>{t('incidentEditModal.uploaded')}</span>
                                                    </div>
                                                    <div className="flex items-center gap-3 mt-1">
                                                        <a 
                                                            href={formData.attachment_url.startsWith('http') ? formData.attachment_url : currentConfig.apiBase.replace('/api/cctv', '') + formData.attachment_url} 
                                                            target="_blank" rel="noreferrer" 
                                                            download
                                                            className="text-[13px] px-3 py-1 bg-white border border-blue-200 text-blue-600 rounded shadow-sm hover:bg-blue-50 transition-colors"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            {t('incidentEditModal.downloadDoc')}
                                                        </a>
                                                        <span className="text-[13px] px-3 py-1 bg-slate-100 border border-slate-200 text-slate-600 rounded shadow-sm hover:bg-slate-200 transition-colors cursor-pointer" onClick={() => document.getElementById('incident-file-upload').click()}>
                                                            {t('incidentEditModal.changeFile')}
                                                        </span>
                                                    </div>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="flex items-center justify-center gap-2 mb-2 w-full">
                                                        <IoCloudUploadOutline className="text-slate-400" size={20} />
                                                        <span className="text-slate-600 text-[15px] font-medium hidden sm:inline">{t('incidentEditModal.dragDrop')}</span>
                                                        <span className="px-3 py-1.5 bg-white border border-blue-200 text-blue-600 rounded text-[14px] font-medium shadow-sm cursor-pointer relative z-10 pointer-events-none">{t('incidentEditModal.chooseFile')}</span>
                                                    </div>
                                                    <p className="text-[12px] text-slate-400">PDF, DOC, DOCX, JPG, PNG (Max: 10MB)</p>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            {/* Tình trạng & Phê duyệt */}
                            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col h-full overflow-hidden">
                                <div className="flex items-center gap-2 mb-3 shrink-0">
                                    <IoShieldCheckmarkOutline className="text-green-500" size={18} />
                                    <h3 className="font-bold text-slate-800 text-[16px]">{t('incidentEditModal.statusApprovalTitle')}</h3>
                                    <span className="text-[14px] text-slate-400 ml-2 font-normal hidden sm:inline">{t('incidentEditModal.statusApprovalDesc')}</span>
                                </div>
                                
                                <div className="flex-1 flex flex-col gap-4 min-h-0">
                                    
                                    {/* Trạng thái khối lớn */}
                                    <div 
                                        className={`bg-orange-50/50 rounded-lg border border-slate-100 flex items-stretch transition-colors shrink-0 ${userData?.role === 'admin' ? 'cursor-pointer hover:bg-orange-50' : 'cursor-not-allowed opacity-90'}`} 
                                        onClick={() => {
                                            if (userData?.role === 'admin') {
                                                toggleStatus();
                                            }
                                        }}
                                        title={userData?.role === 'admin' ? '' : t('incidentEditModal.noPermission', 'Bạn không có quyền chuyển trạng thái')}
                                    >
                                        <div className={`px-4 border-r border-slate-100 flex flex-col items-center justify-center transition-colors ${formData.incident_status === 'resolved' ? 'bg-emerald-50' : formData.incident_status === 'rejected' ? 'bg-rose-50' : formData.incident_status === 'processing' ? 'bg-blue-50' : 'bg-amber-50'}`}>
                                            {formData.incident_status === 'resolved' ? (
                                                <IoCheckmarkCircle className="text-emerald-500" size={28} />
                                            ) : formData.incident_status === 'rejected' ? (
                                                <IoCloseCircle className="text-rose-500" size={28} />
                                            ) : formData.incident_status === 'processing' ? (
                                                <IoHourglassOutline className="text-blue-500" size={28} />
                                            ) : (
                                                <IoHourglassOutline className="text-amber-500" size={28} />
                                            )}
                                        </div>
                                        <div className="px-3 py-2 flex-1">
                                            <p className="text-[12px] text-slate-500 uppercase tracking-wider mb-0.5">{t('incidentEditModal.processingStatus')}</p>
                                            {formData.incident_status === 'resolved' ? (
                                                <p className="text-emerald-600 font-bold text-[17px]">{t('incidentReports.resolved', 'Đã xử lý')}</p>
                                            ) : formData.incident_status === 'rejected' ? (
                                                <p className="text-rose-600 font-bold text-[17px]">{t('incidentReports.rejected', 'Từ chối')}</p>
                                            ) : formData.incident_status === 'processing' ? (
                                                <p className="text-blue-600 font-bold text-[17px]">{t('incidentReports.processing', 'Đang xử lý')}</p>
                                            ) : (
                                                <p className="text-amber-600 font-bold text-[17px]">{t('incidentReports.pending', 'Chờ xử lý')}</p>
                                            )}
                                        </div>
                                        <div className="px-3 py-2 border-l border-slate-100 flex items-center w-[55%]">
                                            <p className="text-[12px] text-slate-500 leading-snug">
                                                {formData.incident_status === 'resolved' 
                                                ? t('incidentEditModal.statusResolvedText', 'Đã hoàn tất xử lý')
                                                : formData.incident_status === 'rejected'
                                                ? t('incidentEditModal.statusRejectedText', 'Đã bị từ chối')
                                                : formData.incident_status === 'processing' 
                                                ? t('incidentEditModal.statusProcessingText', 'Đang xử lý')
                                                : t('incidentEditModal.statusPendingText', 'Đang chờ xử lý')}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Phê duyệt bởi */}
                                    <div className="shrink-0">
                                        <label className="block text-[15px] font-medium text-slate-700 mb-1">{t('incidentEditModal.approvedBy')} <span className="text-red-500">*</span></label>
                                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-col gap-2.5">
                                            <label className={`flex items-center gap-3 group ${userData?.role === 'admin' || userData?.role === 'area_manager' ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`} title={userData?.role === 'admin' || userData?.role === 'area_manager' ? '' : t('incidentEditModal.noPermission', 'Bạn không có quyền check ô này')}>
                                                <input 
                                                    type="checkbox" 
                                                    name="dept_confirm" 
                                                    checked={!!formData.dept_confirm} 
                                                    onChange={handleChange} 
                                                    disabled={userData?.role !== 'admin' && userData?.role !== 'area_manager'}
                                                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:bg-slate-200 disabled:cursor-not-allowed" 
                                                />
                                                <IoPersonOutline className={`size-4 ${userData?.role === 'admin' || userData?.role === 'area_manager' ? 'text-blue-500' : 'text-slate-400'}`} />
                                                <span className={`text-[15px] font-medium transition-colors ${userData?.role === 'admin' || userData?.role === 'area_manager' ? 'text-slate-700 group-hover:text-blue-600' : 'text-slate-500'}`}>
                                                    {t('incidentEditModal.violatorDept')}
                                                </span>
                                            </label>
                                            <div className={`flex flex-col gap-1.5 ${userData?.role === 'admin' || userData?.role === 'product_security' ? '' : 'opacity-70'}`}>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <IoShieldCheckmarkOutline className={`size-4 ${userData?.role === 'admin' || userData?.role === 'product_security' ? 'text-green-500' : 'text-slate-400'}`} />
                                                    <span className={`text-[15px] font-medium ${userData?.role === 'admin' || userData?.role === 'product_security' ? 'text-slate-700' : 'text-slate-500'}`}>
                                                        {t('incidentEditModal.ansp')}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 pl-6">
                                                    <button 
                                                        type="button"
                                                        onClick={() => handleAnspConfirm(formData.ansp_confirm === 1 ? 0 : 1)}
                                                        disabled={userData?.role !== 'admin' && userData?.role !== 'product_security'}
                                                        className={`px-3 py-1.5 rounded text-[13px] font-medium transition-colors border ${formData.ansp_confirm === 1 ? 'bg-green-500 border-green-500 text-white shadow-sm' : 'bg-white border-green-500 text-green-600 hover:bg-green-50'} disabled:opacity-50 disabled:cursor-not-allowed`}
                                                    >
                                                        {t('incidentEditModal.approveBtn', 'Duyệt')}
                                                    </button>
                                                    <button 
                                                        type="button"
                                                        onClick={() => handleAnspConfirm(formData.ansp_confirm === -1 ? 0 : -1)}
                                                        disabled={userData?.role !== 'admin' && userData?.role !== 'product_security'}
                                                        className={`px-3 py-1.5 rounded text-[13px] font-medium transition-colors border ${formData.ansp_confirm === -1 ? 'bg-red-500 border-red-500 text-white shadow-sm' : 'bg-white border-red-500 text-red-600 hover:bg-red-50'} disabled:opacity-50 disabled:cursor-not-allowed`}
                                                    >
                                                        {t('incidentEditModal.rejectBtn', 'Từ chối')}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Ghi chú */}
                                    <div className="flex-1 flex flex-col min-h-[60px]">
                                        <label className="block text-[15px] font-medium text-slate-700 mb-1">{t('incidentEditModal.notes')}</label>
                                        <div className="relative flex-1 flex flex-col">
                                            <textarea 
                                                name="incident_notes" value={formData.incident_notes || ''} onChange={handleChange} maxLength={500}
                                                className="w-full flex-1 bg-white border border-slate-200 rounded-lg px-3 py-2 text-[15px] focus:outline-none focus:border-blue-400 resize-none text-slate-700"
                                                placeholder={t('incidentEditModal.notesPlaceholder')}
                                            ></textarea>
                                            <div className="absolute bottom-2 right-3 bg-white/80 px-1"><span className="text-[13px] text-slate-400">{formData.incident_notes?.length || 0}/500</span></div>
                                        </div>
                                    </div>
                                    
                                </div>
                            </div>

                        </div>

                    </form>

                    {/* Right Column: Violation Image */}
                    <div className="w-full lg:w-[550px] xl:w-[720px] 2xl:w-[840px] shrink-0 bg-black/5 rounded-xl border border-slate-200 overflow-hidden flex flex-col">
                        <div className="px-4 py-3 bg-white border-b border-slate-200 shrink-0 flex items-center gap-2">
                            <h3 className="font-bold text-slate-800 text-[15px]">{t('incidentEditModal.violationImage', 'Hình ảnh vi phạm')}</h3>
                        </div>
                        <div className="flex-1 bg-black flex items-center justify-center relative overflow-hidden">
                            {(incident?.fullshot_url || incident?.thumbshot_url) ? (
                                <img 
                                    src={`${currentConfig.storageBase}${incident.fullshot_url || incident.thumbshot_url}`} 
                                    alt="Violation" 
                                    className="max-w-full max-h-full object-contain" 
                                />
                            ) : (
                                <div className="text-slate-400 text-sm">{t('incidentEditModal.noImage', 'Không có hình ảnh')}</div>
                            )}
                        </div>

                        {/* Audit Trail / History */}
                        <div className="border-t border-slate-200 bg-white p-4 shrink-0 flex flex-col min-h-[200px] max-h-[300px]">
                            <h3 className="font-bold text-slate-800 text-[15px] mb-3 flex items-center gap-2">
                                <IoDocumentTextOutline className="text-blue-500" />
                                {t('incidentEditModal.historyTracking', 'Lịch sử thao tác')}
                            </h3>
                            <div className="flex-1 overflow-y-auto pr-2 relative [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
                                {loadingHistory ? (
                                    <div className="flex items-center justify-center py-10">
                                        <div className="flex flex-col items-center gap-2">
                                            <span className="loading loading-spinner loading-md text-blue-500"></span>
                                            <span className="text-xs text-slate-400 font-medium">{t('incidentEditModal.loadingHistory', 'Đang tải...')}</span>
                                        </div>
                                    </div>
                                ) : historyLogs.length > 0 ? (
                                    <div className="flex flex-col gap-3">
                                        {historyLogs.map((log, index) => (
                                            <div key={log.id} className="flex gap-3 text-sm relative">
                                                {/* Timeline Line */}
                                                {index !== historyLogs.length - 1 && (
                                                    <div className="absolute left-[11px] top-6 bottom-[-12px] w-0.5 bg-slate-200"></div>
                                                )}
                                                
                                                <div className="shrink-0 mt-0.5">
                                                    {log.action_type === 'email_sent' ? (
                                                        <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 z-10 relative">
                                                            <IoCheckmarkCircleOutline size={14} />
                                                        </div>
                                                    ) : log.action_type === 'email_failed' ? (
                                                        <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center text-red-600 z-10 relative">
                                                            <IoCloseCircle size={14} />
                                                        </div>
                                                    ) : (
                                                        <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 z-10 relative">
                                                            <IoPersonOutline size={14} />
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="flex-1 bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                                                    <div className="flex items-center justify-between mb-1">
                                                        <span className="font-semibold text-slate-700">{log.action_by_name ? `${log.action_by_name} (${log.action_by})` : log.action_by}</span>
                                                        <span className="text-xs text-slate-400">{log.created_at}</span>
                                                    </div>
                                                    {log.action_type === 'email_sent' ? (
                                                        <p className="text-slate-600 text-[13px]">Đã gửi email thông báo thành công.</p>
                                                    ) : log.action_type === 'email_failed' ? (
                                                        <p className="text-red-500 text-[13px]">Gửi email thất bại: {log.details ? JSON.parse(log.details).reason || JSON.parse(log.details).message || 'Không rõ lý do' : 'Không rõ lý do'}</p>
                                                    ) : (
                                                        <p className="text-slate-600 text-[13px]">Đã cập nhật trạng thái.</p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center text-slate-400 text-sm py-8 italic">
                                        {t('incidentEditModal.noHistory', 'Chưa có lịch sử thao tác')}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
                
                {/* Footer */}
                <div className="flex items-center justify-end gap-3 px-5 py-3 bg-white border-t border-slate-200 shrink-0">
                    <button type="button" onClick={onClose} className="px-5 py-2 text-[15px] font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
                        {t('incidentEditModal.cancel')}
                    </button>
                    <button type="submit" form="incident-form" disabled={isSaving || isUploading} className="px-6 py-2 text-[15px] font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 flex items-center gap-1.5">
                        {isSaving && <span className="loading loading-spinner loading-xs"></span>}
                        {t('incidentEditModal.saveChanges')}
                    </button>
                </div>
            </div>
        </div>
    );
}
