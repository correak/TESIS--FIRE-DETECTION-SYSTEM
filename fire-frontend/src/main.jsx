import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/main.css";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { ToastProvider } from "./components/ui/ToastContext";

ReactDOM.createRoot(document.getElementById("root")).render(
    <GoogleOAuthProvider clientId="318695930572-60rboni7dhrtphepmsp6ilp8vfls07ab.apps.googleusercontent.com">
        <ToastProvider>
            <App />
        </ToastProvider>
    </GoogleOAuthProvider>
);