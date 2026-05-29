import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { 
    IoSearch, IoAddCircleOutline, IoPencilOutline, IoTrashOutline, 
    IoPersonOutline, IoShieldCheckmarkOutline, IoMapOutline, IoClose
} from 'react-icons/io5';
import { useUserManagement } from '../hooks/useUserManagement';
import { currentConfig } from '../config/factoryConfig';

export default function UserManagement({ userData }) {
    const { t, i18n } = useTranslation('common');
    const { users, locations, loading, error, fetchUsers, saveUser, deleteUser } = useUserManagement();
    
    const [searchTerm, setSearchTerm] = useState('');
    const [locationSearchTerm, setLocationSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [formData, setFormData] = useState({ empno: '', role: 'user', locations: [] });
    const [isSearchingEmp, setIsSearchingEmp] = useState(false);
    const [empSuggestions, setEmpSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const handleSearch = (e) => setSearchTerm(e.target.value);

    const filteredUsers = users.filter(u => {
        if (userData?.role !== 'admin' && u.role === 'admin') return false;
        return u.empno?.toLowerCase().includes(searchTerm.toLowerCase()) ||
               u.role?.toLowerCase().includes(searchTerm.toLowerCase());
    });

    const openAddModal = () => {
        setEditingUser(null);
        setFormData({ empno: '', role: 'user', locations: [] });
        setLocationSearchTerm('');
        setIsModalOpen(true);
    };

    const openEditModal = (user) => {
        setEditingUser(user);
        setFormData({ 
            empno: user.empno, 
            name: user.name || '',
            dept: user.dept || '',
            role: user.role || 'user', 
            locations: user.locations || [] 
        });
        setLocationSearchTerm('');
        setIsModalOpen(true);
    };

    const searchEmployee = async (empno) => {
        if (!empno) return;
        setIsSearchingEmp(true);
        try {
            const res = await fetch(`${currentConfig.apiBase}/getEmployeeInfo`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ empno })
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

    const handleEmpnoChange = (e) => {
        const val = e.target.value;
        setFormData({...formData, empno: val});
        if (!editingUser && val.length >= 2) {
            searchEmployee(val);
        } else {
            setEmpSuggestions([]);
            setShowSuggestions(false);
        }
    };

    const handleSelectEmployee = (emp) => {
        setFormData(prev => ({
            ...prev,
            empno: emp.EMPNO,
            name: emp.NAME_S,
            dept: emp.DEPT_NO
        }));
        setEmpSuggestions([]);
        setShowSuggestions(false);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.empno) return alert('Vui lòng nhập mã thẻ!');
        
        if (!editingUser) {
            // Check for duplicates
            const empnoCheck = formData.empno.toUpperCase();
            const empnoWithZero = empnoCheck.startsWith('0') ? empnoCheck : '0' + empnoCheck;
            const empnoNoZero = empnoCheck.startsWith('0') ? empnoCheck.substring(1) : empnoCheck;
            
            const exists = users.some(u => {
                const uEmpno = u.empno.toUpperCase();
                return uEmpno === empnoCheck || uEmpno === empnoWithZero || uEmpno === empnoNoZero;
            });
            
            if (exists) {
                return alert(`Người dùng với mã thẻ ${formData.empno} đã tồn tại trong hệ thống!`);
            }
        }

        try {
            await saveUser(formData);
            setIsModalOpen(false);
        } catch (err) {
            alert('Lỗi: ' + err.message);
        }
    };

    const handleDelete = async (empno) => {
        if (window.confirm(`Bạn có chắc muốn xóa người dùng ${empno}?`)) {
            try {
                await deleteUser(empno);
            } catch (err) {
                alert('Lỗi: ' + err.message);
            }
        }
    };

    const toggleLocation = (loc) => {
        setFormData(prev => ({
            ...prev,
            locations: prev.locations.includes(loc) 
                ? prev.locations.filter(l => l !== loc)
                : [...prev.locations, loc]
        }));
    };

    const getRoleLabel = (role) => {
        switch (role) {
            case 'admin': return <span className="text-purple-600 bg-purple-100 px-2 py-1 rounded-md text-xs font-bold">Admin</span>;
            case 'product_security': return <span className="text-blue-600 bg-blue-100 px-2 py-1 rounded-md text-xs font-bold">Product Security</span>;
            case 'area_manager': return <span className="text-orange-600 bg-orange-100 px-2 py-1 rounded-md text-xs font-bold">Area Manager</span>;
            default: return <span className="text-slate-500 bg-slate-100 px-2 py-1 rounded-md text-xs font-bold">User</span>;
        }
    };

    const getLocationName = (locString) => {
        if (!locString) return '';
        try {
            const parsed = JSON.parse(locString);
            return parsed[i18n.language] || parsed['vi'] || parsed['en'] || locString;
        } catch (e) {
            return locString;
        }
    };

    const filteredLocations = locations.filter(loc => 
        getLocationName(loc).toLowerCase().includes(locationSearchTerm.toLowerCase())
    );

    return (
        <div className="flex-1 overflow-hidden flex flex-col bg-slate-50 p-4">
            <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col h-full">
                {/* Header */}
                <div className="flex items-center justify-between gap-4 py-4 px-6 border-b border-slate-100 bg-slate-50/30">
                    <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                        <IoPersonOutline size={20} className="text-blue-500" />
                        {t('userMgmt.title', 'Quản lý Người dùng & Phân quyền')}
                    </h3>
                    <div className="flex items-center gap-3">
                        <div className="relative w-64">
                            <IoSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input 
                                type="text" 
                                placeholder={t('userMgmt.search', 'Tìm mã thẻ...')}
                                value={searchTerm}
                                onChange={handleSearch}
                                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                        </div>
                        <button 
                            onClick={openAddModal}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-semibold"
                        >
                            <IoAddCircleOutline size={18} />
                            {t('userMgmt.add', 'Thêm User')}
                        </button>
                    </div>
                </div>

                {/* Table */}
                <div className="flex-1 overflow-auto scrollbar-thin scrollbar-thumb-slate-200">
                    <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 bg-slate-100 z-10 shadow-sm">
                            <tr className="text-[11px] uppercase font-bold text-slate-500 border-b border-slate-200">
                                <th className="px-6 py-3">{t('userMgmt.empno', 'Mã thẻ / ID')}</th>
                                <th className="px-6 py-3">{t('userMgmt.role', 'Phân quyền (Role)')}</th>
                                <th className="px-6 py-3">{t('userMgmt.locations', 'Khu vực quản lý')}</th>
                                <th className="px-6 py-3 text-right">{t('userMgmt.actions', 'Thao tác')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="4" className="p-8 text-center text-slate-500">Đang tải...</td></tr>
                            ) : filteredUsers.map(u => (
                                <tr key={u.empno} className="hover:bg-slate-50 transition-colors">
                                    <td className="px-6 py-4 font-bold text-slate-800">
                                        {u.empno}
                                        {(u.name || u.dept) && (
                                            <div className="text-xs text-slate-500 font-normal mt-0.5">
                                                {u.name} {u.dept && `- ${u.dept}`}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">{getRoleLabel(u.role)}</td>
                                    <td className="px-6 py-4">
                                        {u.role === 'area_manager' ? (
                                            <div className="flex flex-wrap gap-1">
                                                {u.locations?.length > 0 ? (
                                                    <>
                                                        {u.locations.slice(0, 2).map(l => (
                                                            <span key={l} className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-xs text-slate-600 truncate max-w-[120px] block" title={getLocationName(l)}>{getLocationName(l)}</span>
                                                        ))}
                                                        {u.locations.length > 2 && (
                                                            <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-xs text-slate-600 font-bold cursor-help" title={u.locations.slice(2).map(getLocationName).join(', ')}>+{u.locations.length - 2}</span>
                                                        )}
                                                    </>
                                                ) : <span className="text-xs text-red-500 italic">Chưa cấu hình</span>}
                                            </div>
                                        ) : (
                                            <span className="text-xs text-slate-400 italic">Áp dụng toàn bộ</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button onClick={() => openEditModal(u)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg mr-2 transition-colors" title="Sửa">
                                            <IoPencilOutline size={18} />
                                        </button>
                                        <button onClick={() => handleDelete(u.empno)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Xóa">
                                            <IoTrashOutline size={18} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {filteredUsers.length === 0 && !loading && (
                                <tr><td colSpan="4" className="p-8 text-center text-slate-500">Không tìm thấy người dùng nào.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-[800px] max-w-full overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                            <h3 className="text-lg font-bold text-slate-800">
                                {editingUser ? t('userMgmt.editUser', 'Sửa Người dùng') : t('userMgmt.addUser', 'Thêm Người dùng')}
                            </h3>
                            <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-200 rounded-full text-slate-500 transition-colors"><IoClose size={20} /></button>
                        </div>
                        <form onSubmit={handleSave} className="p-6 flex flex-col gap-5">
                            <div className="grid grid-cols-2 gap-5">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">Mã thẻ (EMPNO) <span className="text-red-500">*</span></label>
                                    <div className="relative">
                                        <input 
                                            type="text" 
                                            value={formData.empno} 
                                            onChange={handleEmpnoChange}
                                            onFocus={() => { if(empSuggestions.length > 0) setShowSuggestions(true); }}
                                            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                                            disabled={!!editingUser}
                                            className="w-full pl-4 pr-10 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500 uppercase"
                                            required
                                            autoFocus
                                            placeholder="Nhập mã thẻ..."
                                        />
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                                            {isSearchingEmp ? <span className="loading loading-spinner loading-xs text-blue-500"></span> : <IoSearch size={18} />}
                                        </div>
                                    </div>
                                    
                                    {showSuggestions && empSuggestions.length > 0 && (
                                        <div className="absolute z-50 w-[300px] mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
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
                                    
                                    {formData.name && (
                                        <div className="mt-2 text-[13px] text-slate-600 bg-slate-50 p-2 rounded border border-slate-100">
                                            <span className="font-bold">{formData.name}</span> {formData.dept && `- ${formData.dept}`}
                                        </div>
                                    )}
                                    
                                    {!editingUser && !formData.name && <p className="text-[11px] text-slate-500 mt-1">Mã thẻ được dùng làm tài khoản.</p>}
                                </div>
                                
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">Vai trò (Role)</label>
                                    <select 
                                        value={formData.role} 
                                        onChange={e => setFormData({...formData, role: e.target.value})}
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                                    >
                                        <option value="user">User (Thường)</option>
                                        <option value="area_manager">Area Manager (Quản lý khu vực)</option>
                                        <option value="product_security">Product Security (ANSP)</option>
                                        {userData?.role === 'admin' && <option value="admin">Admin (Toàn quyền)</option>}
                                    </select>
                                </div>
                            </div>

                            {formData.role === 'area_manager' && (
                                <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
                                    <div className="flex items-center justify-between mb-3">
                                        <label className="block text-sm font-bold text-slate-700 flex items-center gap-2">
                                            <IoMapOutline className="text-slate-500" /> Khu vực quản lý
                                        </label>
                                        <div className="relative">
                                            <IoSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 size-3.5" />
                                            <input 
                                                type="text"
                                                placeholder={t('userMgmt.searchLocation', 'Tìm khu vực...')}
                                                value={locationSearchTerm}
                                                onChange={e => setLocationSearchTerm(e.target.value)}
                                                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md focus:ring-1 focus:ring-blue-500 outline-none w-48"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 max-h-64 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300 pr-2">
                                        {filteredLocations.map(loc => (
                                            <label key={loc} className="flex items-center gap-2 cursor-pointer bg-white p-2 rounded border border-slate-200 hover:border-blue-400 transition-colors">
                                                <input 
                                                    type="checkbox" 
                                                    checked={formData.locations.includes(loc)}
                                                    onChange={() => toggleLocation(loc)}
                                                    className="w-4 h-4 rounded text-blue-600 shrink-0"
                                                />
                                                <span className="text-sm font-medium text-slate-700 truncate" title={getLocationName(loc)}>{getLocationName(loc)}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-slate-100">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2 text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors">Hủy bỏ</button>
                                <button type="submit" className="px-5 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-sm">
                                    Lưu thay đổi
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
