import Sidebar from "./Sidebar";
import "../../styles/layout.css";

export default function Layout({ children }) {
    return (
        <div className="layout-wrapper">
            <Sidebar />
            <div className="layout-content">
                <main className="layout-main">
                    {children}
                </main>
            </div>
        </div>
    );
}