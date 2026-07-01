import { useEffect, useState } from "react";
import "../../styles/toast.css";
import { IoIosWarning, IoIosCheckmarkCircle, IoIosInformationCircle, IoIosCloseCircle } from "react-icons/io";

export default function Toast({ title, message, type = "error", onClose, duration = 3000 }) {
    const [visible, setVisible] = useState(true);

   useEffect(() => {
        const timer = setTimeout(() => {
            setVisible(false);
            setTimeout(onClose, 300);
        }, duration);
        return () => clearTimeout(timer);
    }, []);

    const icons = {
        error:   <IoIosCloseCircle size={22} />,
        success: <IoIosCheckmarkCircle size={22} />,
        warning: <IoIosWarning size={22} />,
        info:    <IoIosInformationCircle size={22} />
    };

    return (
        <div className={`toast toast--${type} ${visible ? "toast--in" : "toast--out"}`}>
            <div className="toast__icon">{icons[type]}</div>
            <div className="toast__content">
                {title && <span className="toast__title">{title}</span>}
                <span className="toast__message">{message}</span>
            </div>
            <button className="toast__close" onClick={() => { setVisible(false); setTimeout(onClose, 300); }}>×</button>
        </div>
    );
}