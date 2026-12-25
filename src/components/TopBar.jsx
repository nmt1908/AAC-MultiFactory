import React from 'react';
import LanguageSwitcher from './LanguageSwitcher';
import ModeIndicator from './ModeIndicator';
import EditModeButton from './EditModeButton';
import UserProfileMenu from './UserProfileMenu';
import ManageButton from './ManageButton';
import { currentConfig } from '../config/factoryConfig';
import { hasAnyCameraPermission } from '../utils/sgcPermissions';

/**
 * Top Bar Component - combines language switcher, mode indicator, edit button, and user profile
 * @param {Object} props
 * @param {boolean} props.editMode - current edit mode state
 * @param {Function} props.onToggleEditMode - callback when edit mode toggles
 * @param {Function} props.onChangeLanguage - callback when language changes
 * @param {Function} props.onManageClick - callback when manage button clicked
 * @param {Object} props.userData - user data for profile display
 * @param {Function} props.onLogout - callback when user logs out
 */
function TopBar({ editMode, onToggleEditMode, onChangeLanguage, onManageClick, userData, onLogout }) {
    const authEnabled = currentConfig.authEnabled !== false;
    const isSimpleAuth = Boolean(currentConfig.simpleAuth);

    // CH sử dụng is_manager, VG không dùng; SGC đăng nhập đơn giản (không phân quyền phức tạp)
    const isCHManager = authEnabled && currentConfig.factoryId !== 'vg' && (Number(userData?.is_manager) === 1 || userData?.is_manager === true);

    // Quyền cao nhất (có thể edit map và manage)
    const isAdmin = !authEnabled ||
                    isSimpleAuth ||
                    userData?.role === 'admin' ||
                    userData?.role === 'product_security' ||
                    isCHManager;

    // Quyền chỉ vào màn hình manage
    const canManage = isAdmin ||
        (currentConfig.factoryId === 'sgc' && hasAnyCameraPermission(userData)) ||
        userData?.role === 'area_manager' ||
        userData?.role === 'guard_cctv' ||
        userData?.role === 'guard_backgate';

    return (
        <div className="absolute top-4 right-6 z-0 flex items-center gap-3">
            <LanguageSwitcher onChangeLanguage={onChangeLanguage} />
            <ModeIndicator editMode={editMode} />
            {/* Only show Edit/Manage buttons depending on role */}
            {canManage && <ManageButton onClick={onManageClick} />}
            {isAdmin && <EditModeButton editMode={editMode} onToggle={onToggleEditMode} />}
            {authEnabled && <UserProfileMenu userData={userData} onLogout={onLogout} />}
        </div>
    );
}

export default React.memo(TopBar);
