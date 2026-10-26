import { Routes, Route, useLocation } from "react-router-dom";

import Navbar from "./components/layout/Navbar.jsx";
import Footer from "./components/layout/Footer.jsx";
import ScrollTracker from "./components/layout/ScrollTracker.jsx";

import Home from "./pages/Home.jsx";
import PrivacyPolicy from "./pages/PrivacyPolicy.jsx";

function App() {
  const location = useLocation();

  const isPrivacyPolicy = location.pathname === "/privacy-policy";

  return (
    <>
      <ScrollTracker />

      {!isPrivacyPolicy && <Navbar />}

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
      </Routes>

      <Footer />
    </>
  );
}

export default App;