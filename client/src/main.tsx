import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { ProfileProvider } from "./features/ProfileContext";
import { ToastProvider } from "./components/ui";
import "./styles/index.css";
import { blockCopying } from "./theme/copyProtection";

blockCopying();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <ProfileProvider>
          <App />
        </ProfileProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
