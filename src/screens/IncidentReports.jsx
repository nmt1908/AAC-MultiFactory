import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { IoDownload, IoRefreshOutline, IoSearch } from 'react-icons/io5';
import * as XLSX from 'xlsx';
import { currentConfig } from '../config/factoryConfig';
import Pagination from '../components/Pagination';
import IncidentEditModal from '../components/IncidentEditModal';
import DateRangePicker from '../components/DateRangePicker';

export default function IncidentReports({ userData }) {
    const { t, i18n } = useTranslation();
    const [incidents, setIncidents] = useState([]);
    const [loading, setLoading] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('security'); // 'security' | 'smartphone'
    const [counts, setCounts] = useState({ security: 0, smartphone: 0 });
    
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const [searchDate, setSearchDate] = useState(todayStr);
    
    const [pagination, setPagination] = useState({
        currentPage: 1,
        totalPages: 1,
        total: 0,
        hasNext: false,
        hasPrev: false
    });
    const [selectedIncident, setSelectedIncident] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    const parseLocation = (locStr) => {
        if (!locStr) return '-';
        try {
            const loc = typeof locStr === 'string' ? JSON.parse(locStr) : locStr;
            return loc[i18n.language] || loc.en || loc.vi || locStr;
        } catch (e) {
            return locStr;
        }
    };

    const formatDate = (dateString) => {
        const d = new Date(dateString);
        if (isNaN(d)) return dateString;
        
        const YYYY = d.getFullYear();
        const MM = String(d.getMonth() + 1).padStart(2, '0');
        const DD = String(d.getDate()).padStart(2, '0');
        
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        const ss = String(d.getSeconds()).padStart(2, '0');
        
        return `${YYYY}-${MM}-${DD} ${hh}:${mm}:${ss}`;
    };

    const getEventLabel = (eventCode) => {
        return t(`alerts.shortEvents.${eventCode}`, { defaultValue: eventCode });
    };

    const getEventColor = (eventCode) => {
        switch (eventCode) {
            case 'fire': return 'bg-red-100 text-red-700 border-red-300';
            case 'intruder': return 'bg-yellow-100 text-yellow-700 border-yellow-300';
            case 'smartphone': return 'bg-green-100 text-green-700 border-green-300';
            case 'crowb': return 'bg-purple-100 text-purple-700 border-purple-300';
            case 'crowb2': return 'bg-blue-100 text-blue-700 border-blue-300';
            default: return 'bg-slate-100 text-slate-700 border-slate-300';
        }
    };

    const fetchIncidents = async (page = 1, isSilent = false) => {
        if (!isSilent) setLoading(true);
        try {
            const response = await fetch(`${currentConfig.apiBase}/getIncidentExplanations`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    page, 
                    per_page: 15, 
                    camera_code: searchTerm, 
                    date: searchDate,
                    empno: userData?.empno,
                    type: activeTab
                })
            });
            const data = await response.json();
            if (data.ret_code === 0) {
                setIncidents(data.data.items || []);
                if (data.data.counts) {
                    setCounts(data.data.counts);
                }
                setPagination({
                    currentPage: data.data.pagination.current_page,
                    totalPages: data.data.pagination.total_pages,
                    total: data.data.pagination.total,
                    hasNext: data.data.pagination.has_next,
                    hasPrev: data.data.pagination.has_prev
                });
            }
        } catch (error) {
            console.error('Error fetching incidents:', error);
        } finally {
            if (!isSilent) setLoading(false);
        }
    };

    const exportToExcel = async () => {
        setExporting(true);
        try {
            const fetchAll = async (type) => {
                const response = await fetch(`${currentConfig.apiBase}/getIncidentExplanations`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        page: 1, 
                        per_page: 10000, 
                        camera_code: searchTerm, 
                        date: searchDate,
                        empno: userData?.empno,
                        type
                    })
                });
                const data = await response.json();
                return data.ret_code === 0 ? data.data.items : [];
            };

            const securityItems = await fetchAll('security');
            const smartphoneItems = await fetchAll('smartphone');

            const formatForExcel = (items) => {
                const headerRow = [
                    t('incidentReports.no', 'STT'), t('incidentReports.area', 'Khu vực'), t('incidentReports.cameraCode', 'Mã Camera'),
                    t('incidentReports.alertTime', 'Thời gian'), t('incidentReports.alertType', 'Loại cảnh báo'),
                    t('incidentReports.guardConfirm', 'Bảo vệ xác nhận').replace(/<[^>]+>/g, ''), 
                    t('incidentReports.deptConfirm', 'Bộ phận LQ xác nhận').replace(/<[^>]+>/g, ''), 
                    t('incidentReports.anspConfirm', 'PS xác nhận').replace(/<[^>]+>/g, ''), 
                    t('incidentReports.status', 'Tình trạng'), t('incidentReports.notes', 'Ghi chú')
                ];
                
                const dataArrays = items.map((item, idx) => [
                    idx + 1,
                    parseLocation(item.cctv_location),
                    item.camera_code,
                    formatDate(item.created_at),
                    getEventLabel(item.event_code),
                    item.status === 'true' ? t('incidentReports.correct', 'Đúng') : item.status === 'fail' ? t('incidentReports.incorrect', 'Sai') : t('incidentReports.unclear', 'Chưa rõ'),
                    item.dept_confirm ? t('incidentReports.confirmed', 'Đã xác nhận') : t('incidentReports.unconfirmed', 'Chưa xác nhận'),
                    item.ansp_confirm ? t('incidentReports.confirmed', 'Đã xác nhận') : t('incidentReports.unconfirmed', 'Chưa xác nhận'),
                    item.incident_status === 'resolved' ? t('incidentReports.resolved', 'Đã xử lý') : item.incident_status === 'rejected' ? t('incidentReports.rejected', 'Từ chối') : item.incident_status === 'processing' ? t('incidentReports.processing', 'Đang xử lý') : t('incidentReports.pending', 'Chờ xử lý'),
                    item.incident_notes || '-'
                ]);

                return [
                    [`Ngày xuất / Export Date: ${formatDate(new Date())}`],
                    [], // empty row
                    headerRow,
                    ...dataArrays
                ];
            };

            const wsSecurity = XLSX.utils.aoa_to_sheet(formatForExcel(securityItems));
            const wsSmartphone = XLSX.utils.aoa_to_sheet(formatForExcel(smartphoneItems));

            // Adjust column widths for better readability
            const colWidths = [{wch: 5}, {wch: 15}, {wch: 15}, {wch: 25}, {wch: 15}, {wch: 15}, {wch: 20}, {wch: 15}, {wch: 15}, {wch: 30}];
            wsSecurity['!cols'] = colWidths;
            wsSmartphone['!cols'] = colWidths;

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, wsSecurity, "Security Incidents");
            XLSX.utils.book_append_sheet(wb, wsSmartphone, "Smartphone Violations");

            XLSX.writeFile(wb, `Incident_Reports_${searchDate}.xlsx`);
        } catch (error) {
            console.error('Error exporting to excel:', error);
            alert(t('incidentReports.exportError', 'Có lỗi xảy ra khi xuất Excel.'));
        } finally {
            setExporting(false);
        }
    };

    useEffect(() => {
        fetchIncidents(1, false);
        
        // 30s polling ngầm để giảm tải db (too many connections)
        const intervalId = setInterval(() => {
            fetchIncidents(1, true);
        }, 30000);

        return () => clearInterval(intervalId);
    }, [searchTerm, searchDate, activeTab]);

    return (
        <div className="flex-1 overflow-hidden flex flex-col bg-slate-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col h-full">
                {/* Header */}
                <div className="flex items-center justify-between gap-4 py-3 px-6 border-b border-slate-100 bg-slate-50/30">
                    <div className="flex items-center gap-6">
                        <h3 className="text-lg font-bold text-slate-800 tracking-tight shrink-0">{t('incidentReports.title', 'Giải trình sự cố')}</h3>
                        {/* Top Tabs */}
                        <div className="flex bg-slate-200/60 p-1 rounded-xl">
                            <button 
                                onClick={() => setActiveTab('security')}
                                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'security' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'} flex items-center gap-2`}
                            >
                                <span>{t('incidentReports.securityIncidents', 'Sự cố An ninh')}</span>
                                <span className={`text-[10px] min-w-[1.25rem] px-1 rounded-full ${activeTab === 'security' ? 'bg-slate-900 text-white' : 'bg-slate-300 text-slate-600'}`}>{counts.security || 0}</span>
                            </button>
                            <button 
                                onClick={() => setActiveTab('smartphone')}
                                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${activeTab === 'smartphone' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'} flex items-center gap-2`}
                            >
                                <span>{t('incidentReports.smartphoneViolations', 'Vi phạm Điện thoại')}</span>
                                <span className={`text-[10px] min-w-[1.25rem] px-1 rounded-full ${activeTab === 'smartphone' ? 'bg-slate-900 text-white' : 'bg-slate-300 text-slate-600'}`}>{counts.smartphone || 0}</span>
                            </button>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="relative group w-64">
                            <IoSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-900 transition-colors" size={14} />
                            <input
                                type="text"
                                placeholder={t('incidentReports.searchPlaceholder')}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-4 focus:ring-slate-900/5 focus:border-slate-400 transition-all outline-none"
                            />
                        </div>
                        <div className="relative group w-56 flex items-center bg-slate-900 rounded-lg">
                            <DateRangePicker
                                fromDate={searchDate}
                                toDate={searchDate}
                                onChange={(from) => setSearchDate(from)}
                            />
                        </div>
                        <button
                            onClick={exportToExcel}
                            disabled={exporting || (!counts.security && !counts.smartphone)}
                            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all text-sm font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <IoDownload size={16} className={exporting ? 'animate-bounce' : ''} />
                            {exporting ? t('incidentReports.exporting', 'Đang xuất...') : t('incidentReports.exportExcel', 'Xuất Excel')}
                        </button>
                        <button
                            onClick={() => fetchIncidents(1, false)}
                            className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-all text-sm font-bold border border-slate-200"
                        >
                            <IoRefreshOutline size={16} className={loading ? 'animate-spin' : ''} />
                            {t('incidentReports.refresh')}
                        </button>
                    </div>
                </div>

                {/* Table */}
                <div className="flex-1 overflow-auto scrollbar-thin scrollbar-thumb-slate-200">
                    <table className="w-full text-left border-collapse min-w-max">
                        <thead className="sticky top-0 bg-white z-10 shadow-sm">
                            <tr className="text-[10px] uppercase font-bold text-slate-500 bg-slate-100/80 border-b border-slate-200 whitespace-nowrap">
                                <th className="px-4 py-3 border-r border-slate-200/50 text-center">{t('incidentReports.no')}</th>
                                <th className="px-4 py-3 border-r border-slate-200/50">{t('incidentReports.area')}</th>
                                <th className="px-4 py-3 border-r border-slate-200/50">{t('incidentReports.cameraCode')}</th>
                                <th className="px-4 py-3 border-r border-slate-200/50">{t('incidentReports.alertTime')}</th>
                                <th className="px-4 py-3 border-r border-slate-200/50 text-center">{t('incidentReports.alertType')}</th>
                                <th className="px-4 py-3 border-r border-slate-200/50 text-center" dangerouslySetInnerHTML={{ __html: t('incidentReports.guardConfirm') }}></th>
                                <th className="px-4 py-3 border-r border-slate-200/50 text-center" dangerouslySetInnerHTML={{ __html: t('incidentReports.deptConfirm') }}></th>
                                <th className="px-4 py-3 border-r border-slate-200/50 text-center" dangerouslySetInnerHTML={{ __html: t('incidentReports.anspConfirm') }}></th>
                                <th className="px-4 py-3 border-r border-slate-200/50 text-center">{t('incidentReports.status')}</th>
                                <th className="px-4 py-3">{t('incidentReports.notes')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan="16" className="p-8 text-center text-slate-500">{t('incidentReports.loading')}</td>
                                </tr>
                            ) : incidents.length === 0 ? (
                                <tr>
                                    <td colSpan="16" className="p-8 text-center text-slate-500">{t('incidentReports.noData')}</td>
                                </tr>
                            ) : (
                                incidents.map((item, index) => (
                                    <tr key={item.id} className="hover:bg-slate-50 transition-colors whitespace-nowrap text-sm cursor-pointer" onClick={() => { setSelectedIncident(item); setIsModalOpen(true); }}>
                                        <td className="px-4 py-3 border-r border-slate-100 text-slate-500 text-center">{index + 1}</td>
                                        <td className="px-4 py-3 border-r border-slate-100 font-medium text-slate-700">{parseLocation(item.cctv_location)}</td>
                                        <td className="px-4 py-3 border-r border-slate-100 font-bold text-slate-900">{item.camera_code}</td>
                                        <td className="px-4 py-3 border-r border-slate-100 font-mono text-[12px] text-slate-600">{formatDate(item.created_at)}</td>
                                        <td className="px-4 py-3 border-r border-slate-100 text-center">
                                            <span className={`inline-block px-2 py-1 rounded-lg text-xs font-bold border ${getEventColor(item.event_code)}`}>
                                                {getEventLabel(item.event_code)}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 border-r border-slate-100 bg-blue-50/30">
                                            <div className="flex flex-col items-center">
                                                <span className={`font-bold ${item.status === 'true' ? 'text-green-600' : item.status === 'fail' ? 'text-red-600' : 'text-orange-500'}`}>
                                                    {item.status === 'true' ? t('incidentReports.correct') : item.status === 'fail' ? t('incidentReports.incorrect') : t('incidentReports.unclear')}
                                                </span>
                                                {item.verifier && <span className="text-[10px] text-slate-500 mt-0.5">{item.verifier_name ? `${item.verifier_name} (${item.verifier})` : item.verifier}</span>}
                                                {item.reason && <span className="text-[10px] text-slate-500 italic mt-0.5" title={item.reason}>{t('incidentReports.reason')} {item.reason.length > 10 ? item.reason.substring(0,10)+'...' : item.reason}</span>}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 border-r border-slate-100 text-center">
                                            {item.dept_confirm ? <span className="text-green-600 font-bold text-[10px]">{t('incidentReports.confirmed')}</span> : <span className="text-slate-300 text-[10px]">{t('incidentReports.unconfirmed')}</span>}
                                        </td>
                                        <td className="px-4 py-3 border-r border-slate-100 text-center">
                                            {item.ansp_confirm ? <span className="text-blue-600 font-bold text-[10px]">{t('incidentReports.confirmed')}</span> : <span className="text-slate-300 text-[10px]">{t('incidentReports.unconfirmed')}</span>}
                                        </td>
                                        <td className="px-4 py-3 border-r border-slate-100 text-center">
                                            <span className={`px-2 py-1 rounded-md text-xs font-bold ${
                                                item.incident_status === 'resolved' ? 'bg-green-100 text-green-700' : 
                                                item.incident_status === 'rejected' ? 'bg-red-100 text-red-700' : 
                                                item.incident_status === 'processing' ? 'bg-blue-100 text-blue-700' :
                                                'bg-yellow-100 text-yellow-700'
                                            }`}>
                                                {item.incident_status === 'resolved' ? t('incidentReports.resolved', 'Đã xử lý') : 
                                                 item.incident_status === 'rejected' ? t('incidentReports.rejected', 'Từ chối') : 
                                                 item.incident_status === 'processing' ? t('incidentReports.processing', 'Đang xử lý') :
                                                 t('incidentReports.pending', 'Chờ xử lý')}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 max-w-[300px] truncate text-slate-500" title={item.incident_notes}>{item.incident_notes || '-'}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {!loading && incidents.length > 0 && (
                    <div className="border-t border-slate-200 bg-white flex-shrink-0 z-10">
                        <Pagination
                            currentPage={pagination.currentPage}
                            totalPages={pagination.totalPages}
                            hasNext={pagination.hasNext}
                            hasPrev={pagination.hasPrev}
                            totalItems={pagination.total}
                            onPageChange={(page) => fetchIncidents(page)}
                        />
                    </div>
                )}
            </div>

            {/* Modal Edit */}
            <IncidentEditModal
                isOpen={isModalOpen}
                onClose={() => { setIsModalOpen(false); setSelectedIncident(null); }}
                incident={selectedIncident}
                onSave={() => fetchIncidents(pagination.currentPage)}
                userData={userData}
            />
        </div>
    );
}
