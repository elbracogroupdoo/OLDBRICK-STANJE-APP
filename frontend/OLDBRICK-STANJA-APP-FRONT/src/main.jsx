import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";
import { installScanDiag } from "./utils/scanDiag";

// PRIVREMENO (task 032): dijagnostika probe skenera, salje samo na probnom portu 4174
installScanDiag();

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
