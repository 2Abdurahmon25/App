import "./Navbar.css";
import Button from "./Button";

function Navbar() {
  return (
    <header className="navbar">
      <nav className="navbar-links">
        <a href="/">Home</a>
        <a href="/courses">Courses</a>
        <a href="/about">About</a>
        <a href="/contact">Contact</a>
        <a href="/create-account">Sign up</a>
      </nav>

      <div className="navbar-actions">
        <a href="/login" className="login-link">
          Login
        </a>

        <Button variant="primary">Get Started</Button>
      </div>
    </header>
  );
}

export default Navbar;
