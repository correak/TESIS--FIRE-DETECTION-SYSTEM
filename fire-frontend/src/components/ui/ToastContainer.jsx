import Toast from "./Toast";

export default function ToastContainer({ toasts, onRemove }) {
    return (
        <div style={{ position: "fixed", top: 20, right: 20, zIndex: 9999, display: "flex", flexDirection: "column", gap: 10 }}>
            {toasts.map(t => (
               <Toast key={t.id} title={t.title} message={t.message} type={t.type} onClose={() => onRemove(t.id)} />
            ))}
        </div>
    );
}