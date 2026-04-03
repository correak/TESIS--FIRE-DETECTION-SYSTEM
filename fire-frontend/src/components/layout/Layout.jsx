import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import "../../styles/layout.css"; 

export default function Layout({ children }) {
  return (
    <div className="layout-wrapper">
      <Sidebar />
      <div className="layout-content">
        <Navbar />
        <main className="layout-main">
          {children}
        </main>
      </div>
    </div>
  );
}
