import { useState, useCallback } from 'react';
import { currentConfig } from '../config/factoryConfig';

export const useUserManagement = () => {
    const [users, setUsers] = useState([]);
    const [locations, setLocations] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        try {
            const response = await fetch(`${currentConfig.apiBase}/getUsers`);
            const data = await response.json();
            if (data.ret_code === 0) {
                setUsers(data.data || []);
                if (data.locations) {
                    setLocations(data.locations);
                }
            } else {
                throw new Error(data.msg || 'Error fetching users');
            }
        } catch (err) {
            console.error('fetchUsers error:', err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    const saveUser = useCallback(async (userData) => {
        try {
            const response = await fetch(`${currentConfig.apiBase}/saveUser`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(userData)
            });
            const data = await response.json();
            if (data.ret_code === 0) {
                await fetchUsers(); // Refresh list
                return true;
            } else {
                throw new Error(data.msg || 'Error saving user');
            }
        } catch (err) {
            console.error('saveUser error:', err);
            throw err;
        }
    }, [fetchUsers]);

    const deleteUser = useCallback(async (empno) => {
        try {
            const response = await fetch(`${currentConfig.apiBase}/deleteUser`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ empno })
            });
            const data = await response.json();
            if (data.ret_code === 0) {
                await fetchUsers(); // Refresh list
                return true;
            } else {
                throw new Error(data.msg || 'Error deleting user');
            }
        } catch (err) {
            console.error('deleteUser error:', err);
            throw err;
        }
    }, [fetchUsers]);

    return {
        users,
        locations,
        loading,
        error,
        fetchUsers,
        saveUser,
        deleteUser
    };
};
