// src/App.jsx
import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./i18n"; // import cấu hình i18n
import Home from "./screens/Home";
import SplashScreen from "./screens/SplashScreen";
import Login from "./screens/Login";
import AuthCallback from "./screens/AuthCallback";
import ManageEvents from "./screens/ManageEvents";
import UnauthorizedDialog from "./components/UnauthorizedDialog";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { currentConfig } from "./config/factoryConfig";

// Wrapper Component để xử lý logic Dialog và Splash chung
const AppContent = () => {
  const [showSplash, setShowSplash] = useState(true);
  const { isCheckingAuth, hasAccess, userData, logout } = useAuth();

  // Splash screen timer & Map Image Preloader
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 3000);

    const imagesToPreload = [];
    if (currentConfig.mapImage) imagesToPreload.push(currentConfig.mapImage);
    if (currentConfig.floors) {
      currentConfig.floors.forEach(f => {
        if (f.mapImage) imagesToPreload.push(f.mapImage);
      });
    }

    const uniqueImages = [...new Set(imagesToPreload)];
    uniqueImages.forEach(src => {
      const img = new Image();
      img.src = src;
    });

    return () => clearTimeout(timer);
  }, []);

  if (showSplash || isCheckingAuth) {
    return <SplashScreen />;
  }

  return (
    <>
      <Routes>
        <Route
          path="/login"
          element={currentConfig.authEnabled === false ? <Navigate to="/home" replace /> : <Login />}
        />
        <Route
          path="/auth/callback"
          element={currentConfig.authEnabled === false ? <Navigate to="/home" replace /> : <AuthCallback />}
        />
        
        <Route element={<ProtectedRoute />}>
          <Route path="/home" element={<Home />} />
          <Route path="/manage" element={<ManageEvents />} />
        </Route>

        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>

      {/* Show unauthorized dialog over any screen if access is lost */}
      {currentConfig.authEnabled !== false && !hasAccess && (
        <UnauthorizedDialog userData={userData} onLogout={logout} />
      )}
    </>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AppContent />
      </BrowserRouter>
    </AuthProvider>
  );
}
