import "./main.css";
import React from "react";
import ReactDOM from "react-dom/client";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import CreateAccount from "./pages/CreateAccount.jsx";

const currentPath = window.location.pathname;
const Page =
  currentPath === "/create-account"
    ? CreateAccount
    : currentPath === "/login"
      ? Login
      : Home;

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Page />
  </React.StrictMode>
);
