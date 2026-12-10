import { Outlet } from "react-router-dom";
import Header from "./Header.jsx";
import Footer from "./Footer.jsx";

// Bendras visų puslapių rėmas: Header - turinys (Outlet) - Footer
export default function Layout() {
  return (
    <div className="app">
      <Header />
      <main className="content">
        <div className="container">
          <Outlet />
        </div>
      </main>
      <Footer />
    </div>
  );
}
