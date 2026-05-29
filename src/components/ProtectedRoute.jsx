import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import SplashScreen from '../screens/SplashScreen';

export default function ProtectedRoute({ allowedRoles }) {
    const { isAuthenticated, isCheckingAuth, userData } = useAuth();
    const location = useLocation();

    if (isCheckingAuth) {
        return <SplashScreen />;
    }

    if (!isAuthenticated) {
        // Chuyển hướng về login và lưu lại URL đang cố truy cập
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // Role-based Access Control (RBAC)
    if (allowedRoles && !allowedRoles.includes(userData?.role)) {
        // Nếu không có quyền, đá về trang mặc định theo role
        if (userData?.role === 'area_manager') {
            return <Navigate to="/manage" replace />;
        }
        return <Navigate to="/home" replace />;
    }

    // Nếu area_manager cố truy cập trang Home, ép sang Manage
    if (userData?.role === 'area_manager' && location.pathname === '/home') {
        return <Navigate to="/manage" replace />;
    }

    return <Outlet />;
}
