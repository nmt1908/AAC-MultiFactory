import { useTranslation } from 'react-i18next';
import { currentConfig } from '../config/factoryConfig';

export default function LevelSwitcher({ selectedFloor, onFloorChange, dynamicFloors = [] }) {
    const { t } = useTranslation('common');

    // Dynamic backend floors take priority when >= 2 active visible floors exist
    if (Array.isArray(dynamicFloors) && dynamicFloors.length > 1) {
        return (
            <div className="flex items-center bg-white/95 backdrop-blur shadow-md border border-slate-200 rounded-full h-9 px-1 overflow-x-auto max-w-[60vw]">
                {dynamicFloors.map((floor) => {
                    const isActive = selectedFloor === floor.floor_code;
                    return (
                        <button
                            key={floor.floor_code}
                            onClick={() => onFloorChange(floor.floor_code)}
                            className={`
                                relative h-7 px-3 rounded-full text-[11px] font-bold transition-all duration-200 whitespace-nowrap
                                ${isActive
                                    ? 'bg-slate-900 text-white shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}
                            `}
                            title={`${floor.floor_name} (${floor.floor_code} v${floor.version})`}
                        >
                            {floor.floor_name}
                        </button>
                    );
                })}
            </div>
        );
    }

    // Legacy static floor switcher (CH factory)
    const floors = currentConfig.floors || [];
    if (floors.length <= 1 || !currentConfig.useLevelSwitcher) return null;

    return (
        <div className="flex items-center bg-white shadow-md border border-slate-200 rounded-full h-9 px-1 overflow-hidden">
            {floors.map((floor) => {
                const isActive = selectedFloor === floor.id;
                const floorLabel = floor.id.replace('floor', '');

                return (
                    <button
                        key={floor.id}
                        onClick={() => onFloorChange(floor.id)}
                        className={`
                            relative h-7 px-3 rounded-full text-[11px] font-bold transition-all duration-200
                            ${isActive
                                ? 'bg-slate-900 text-white shadow-sm'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'}
                        `}
                        title={t(floor.labelKey)}
                    >
                        {floorLabel}
                    </button>
                );
            })}
        </div>
    );
}
