import { useState, useCallback } from "react";

export function useToast() {
    const [toasts, setToasts] = useState([]);

    const showToast = useCallback((title, message, type = "error") => {
        const id = Date.now();
        setToasts(prev => {
            const yaExiste = prev.some(t => t.title === title && t.type === type);
            if (yaExiste) return prev;
            return [...prev, { id, title, message, type }];
        });
    }, []);

    const removeToast = useCallback((id) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    return { toasts, showToast, removeToast };
}