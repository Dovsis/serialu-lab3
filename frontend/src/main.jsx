import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";

// CSS tvarka svarbi: kintamieji -> bazė -> išdėstymas -> komponentai
import "./styles/variables.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/components.css";
import "./styles/forms.css";
import "./styles/toast.css";
import "./styles/modal.css";
import "./styles/pages.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
