import { useState, useEffect, useRef } from 'react';
import { currentConfig } from '../config/factoryConfig';
import { getSgcAuthHeaders } from '../utils/sgcPermissions';

const WARNING_WINDOW_SECONDS = 4 * 60 * 60; // 4 hours
const POLLING_INTERVAL = 5000; // 5 seconds

/**
 * Hook để polling alerts từ API
 * @param {Function} onPanelStateChange - callback khi cần thay đổi panel state
 * @returns {Object} { alerts, loading, error }
 */
export function useAlertsApi(role, editMode, viewCamera, viewedAlert, onPanelStateChange) {
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(Boolean(currentConfig.apiBase));
    const [error, setError] = useState(null);

    // Track previous unseen IDs to detect NEW unseen alerts
    const prevUnseenIdsRef = useRef(new Set());

    useEffect(() => {
        if (!currentConfig.apiBase) return;

        const fetchAlerts = async () => {
            try {
                const res = await fetch(`${currentConfig.apiBase}/warning/recent?role=${role || ''}`, {
                    method: 'GET',
                    headers: { ...getSgcAuthHeaders() },
                });

                if (!res.ok) throw new Error(`HTTP ${res.status}`);

                const data = await res.json();
                console.log("[DEBUG] useAlertsApi RAW data samples:", data.data ? data.data.slice(0, 3) : "no data");
                if (data.ret_code !== 0 || !Array.isArray(data.data)) {
                    throw new Error('Invalid warning response');
                }

                const nowSec = Math.floor(Date.now() / 1000);
                const fourHoursAgo = nowSec - WARNING_WINDOW_SECONDS;

                // Lọc 4 giờ gần nhất
                const filtered = data.data.filter((ev) => {
                    if (typeof ev.created_unix !== 'number') return true;
                    return ev.created_unix >= fourHoursAgo;
                });

                // Sort mới → cũ
                filtered.sort((a, b) => (b.created_unix || 0) - (a.created_unix || 0));

                // Map thumbnail
                const mapped = filtered.map((ev) => {
                    const showThumb = true; // tạm thời luôn show để debug

                    return {
                        ...ev,
                        thumbUrl:
                            showThumb && ev.thumbshot_url
                                ? `${currentConfig.storageBase}${ev.thumbshot_url}`
                                : null,
                        fullUrl: ev.fullshot_url
                            ? `${currentConfig.storageBase}${ev.fullshot_url}`
                            : null,
                    };
                });

                // Compute unseen alerts (since backend filters by status, all returned are unseen/actionable)
                const unseenAlerts = mapped;

                // Get current unseen IDs
                const currentUnseenIds = new Set(unseenAlerts.map(a => a.id).filter(id => id != null));

                // Check if there are NEW unseen alerts (not in previous set)
                const hasNewUnseen = Array.from(currentUnseenIds).some(id => !prevUnseenIdsRef.current.has(id));

                // Update ref for next comparison
                prevUnseenIdsRef.current = currentUnseenIds;

                setAlerts(mapped);
                setLoading(false);
                setError(null);

                // Auto open/close panel - only open when NEW unseen alerts appear
                if (onPanelStateChange) {
                    if (hasNewUnseen && unseenAlerts.length > 0) {
                        // Có alert MỚI chưa xem
                        if (!editMode) {
                            onPanelStateChange({
                                isPanelOpen: true,
                                viewCamera: null
                            });
                        }
                    } else if (unseenAlerts.length === 0) {
                        // Không còn alert chưa xem
                        if (!editMode && !viewCamera && !viewedAlert) {
                            onPanelStateChange({ isPanelOpen: false });
                        }
                    }
                }
            } catch (err) {
                console.error('Polling warning events failed:', err);
                setError(err);
                setLoading(false);
            }
        };

        fetchAlerts(); // gọi lần đầu

        const intervalId = setInterval(fetchAlerts, POLLING_INTERVAL);
        return () => clearInterval(intervalId);
    }, [role, editMode, viewCamera, viewedAlert, onPanelStateChange]);

    return { alerts, loading, error };
}
