import { createContext, useContext } from "react";
import { useToast } from "../../utils/useToast";
import ToastContainer from "./ToastContainer";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
    const { toasts, showToast, removeToast } = useToast();

    return (
        <ToastContext.Provider value={{ showToast }}>
            <ToastContainer toasts={toasts} onRemove={removeToast} />
            {children}
        </ToastContext.Provider>
    );
}

export function useToastGlobal() {
    return useContext(ToastContext);
}