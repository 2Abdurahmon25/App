import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./components/Button.css";
import { initGlobalErrorShake } from "./components/errorShake.js";

initGlobalErrorShake();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
