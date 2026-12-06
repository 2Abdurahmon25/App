import "./Navbar.css";

function Navbar() {
  return (
    <header className="navbar">
      <a className="navbar-logo" href="/" aria-label="Edu home">
        edu<span>.</span>
      </a>
      <nav className="navbar-links">
        <a href="/">Home</a>
        <a href="/#courses">Courses</a>
        <a href="/#about">About</a>
        <a href="/#contact">Contact</a>
      </nav>

      <div className="navbar-actions">
        <a href="/login" className="login-link">
          Login
        </a>
        <a className="btn btn-primary navbar-cta" href="/create-account">
          Get started
        </a>
      </div>
    </header>
  );
}

export default Navbar;
