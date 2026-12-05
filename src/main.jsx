import "./main.css";
import React from "react";
import ReactDOM from "react-dom/client";
import Home from "./pages/Home.jsx";
import Login from "./pages/Accounts/Login.jsx";
import CreateAccount from "./pages/Accounts/CreateAccount.jsx";
import VerifyEmail from "./pages/Accounts/VerifyEmail.jsx";

const currentPath = window.location.pathname;
const page =
  currentPath === "/create-account"
    ? CreateAccount
    : currentPath === "/login"
      ? Login
      : currentPath === "/verify-email"
        ? VerifyEmail
        : Home;

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {React.createElement(page)}
  </React.StrictMode>
);
