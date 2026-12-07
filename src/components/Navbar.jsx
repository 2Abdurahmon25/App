import "./Navbar.css";

function Navbar() {
  return (
    <header className="navbar">
      <a className="navbar-logo" href="/" aria-label="Edu bosh sahifasi">
        edu<span>.</span>
      </a>
      <nav className="navbar-links">
        <a href="/">Bosh sahifa</a>
        <a href="/#courses">Kurslar</a>
        <a href="/#about">Biz haqimizda</a>
        <a href="/#contact">Aloqa</a>
      </nav>

      <div className="navbar-actions">
        <a href="/login" className="login-link">
          Kirish
        </a>
        <a className="btn btn-primary navbar-cta" href="/create-account">
          Boshlash
        </a>
      </div>
    </header>
  );
}

export default Navbar;
