// src/screens/SplashScreen.jsx
import Lottie from "lottie-react";
import { useTranslation } from "react-i18next";
import logoAnim from "../assets/lotties/LogoAppAnimation.json";
import logoAnimCH from "../assets/lotties/LogoAppCHAnimation.json";
import { currentConfig } from "../config/factoryConfig";

export default function SplashScreen() {
  const { t } = useTranslation("common");
  const isCH = currentConfig.factoryId === 'ch';
  const isSGC = currentConfig.factoryId === 'sgc';
  const sgcLogoUrl = (import.meta.env.BASE_URL + (import.meta.env.VITE_APP_LOGO || 'logo_sgc.png')).replace(/\/\//g, '/');

  const accentColor = isSGC ? "#7a9319" : isCH ? "#046836" : "#ff8b3a";
  const glowColor = isSGC ? "#a8be2c" : isCH ? "#10b981" : "#ff8b3a";

  return (
    <div className="w-screen h-screen bg-white flex flex-col items-center justify-center text-slate-900">
      {/* Logo = 1/6 chiều cao màn hình */}
      <div
        className="relative flex items-center justify-center"
        style={{
          height: "16.6vh",
          width: "16.6vh",
        }}
      >
        <div
          className="absolute inset-0 rounded-full blur-2xl opacity-50"
          style={{
            background: `radial-gradient(circle at center, ${glowColor} 0%, transparent 70%)`,
          }}
        />
        {isSGC ? (
          <img
            src={sgcLogoUrl}
            alt="Can Sports Cambodia Logo"
            className="relative w-full h-full object-contain animate-pulse select-none pointer-events-none"
          />
        ) : (
          <Lottie
            animationData={isCH ? logoAnimCH : logoAnim}
            loop
            autoplay
            className="relative w-full h-full"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              pointerEvents: "none",
            }}
            rendererSettings={{
              preserveAspectRatio: "xMidYMid meet",
            }}
          />
        )}
      </div>

      {/* Tên app */}
      <h1
        className="
          mt-6 
          font-semibold 
          tracking-[0.25em] 
          uppercase 
          text-center
        "
        style={{
          color: accentColor,
          fontSize: "clamp(24px, 4vh, 36px)",
        }}
      >
        {t("appName")}
      </h1>

      {/* Subtitle */}
      <p className="mt-3 text-xs md:text-sm text-slate-500 tracking-wide text-center">
        {t("splash.subtitle")}
      </p>
    </div>
  );
}
