import Navbar from "../components/Navbar";
import "./Home.css";

function Home() {
  return (
    <div className="home-page">
      <Navbar />
      <main>
        <section className="home-hero">
          <div className="home-hero-copy">
            <p className="home-kicker">LEARN SOMETHING NEW EVERY DAY</p>
            <h1>
              Make learning
              <br />
              <span>part of your life.</span>
            </h1>
            <p className="home-hero-description">
              Build useful skills, explore new ideas, and keep moving toward
              your goals with learning that fits your schedule.
            </p>
            <div className="home-hero-actions">
              <a className="btn btn-primary" href="/create-account">
                Start learning
              </a>
              <a className="home-text-link" href="#courses">
                Explore learning paths <span aria-hidden="true">→</span>
              </a>
            </div>
            <p className="home-note">
              Your next step starts with one lesson.
            </p>
          </div>

          <div
            className="home-visual"
            role="img"
            aria-label="A preview of your learning dashboard"
          >
            <div className="home-orbit home-orbit-one" />
            <div className="home-orbit home-orbit-two" />
            <div className="home-learning-card">
              <div className="home-card-heading">
                <div>
                  <p className="home-card-label">YOUR LEARNING SPACE</p>
                  <h2>Progress, at a glance.</h2>
                </div>
                <span className="home-card-mark" aria-hidden="true">
                  E
                </span>
              </div>
              <div className="home-progress">
                <div className="home-progress-label">
                  <span>This week</span>
                  <strong>Keep it going</strong>
                </div>
                <div className="home-progress-bars" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <div className="home-weekdays" aria-hidden="true">
                  <span>M</span>
                  <span>T</span>
                  <span>W</span>
                  <span>T</span>
                  <span>F</span>
                  <span>S</span>
                  <span>S</span>
                </div>
              </div>
              <div className="home-next-lesson">
                <span className="home-lesson-icon" aria-hidden="true">
                  01
                </span>
                <span>
                  <strong>One step at a time</strong>
                  <small>Your learning journey starts here</small>
                </span>
                <span className="home-lesson-arrow" aria-hidden="true">
                  →
                </span>
              </div>
            </div>
            <div className="home-floating-note">
              <span aria-hidden="true">+</span>
              Make room to grow
            </div>
          </div>
        </section>

        <section className="home-benefits" aria-label="Learning benefits">
          <p>Learning that works for you</p>
          <div>
            <span>Flexible by design</span>
            <span>Clear next steps</span>
            <span>Progress you can see</span>
          </div>
        </section>

        <section className="home-section home-courses" id="courses">
          <div className="home-section-heading">
            <div>
              <p className="home-kicker">FIND YOUR NEXT STEP</p>
              <h2>Explore a learning path</h2>
            </div>
            <p>
              Start with a subject that interests you. There is always more to
              discover.
            </p>
          </div>
          <div className="home-path-grid">
            <article className="home-path-card home-path-green">
              <span className="home-path-number">01 / BUILD</span>
              <div
                className="home-path-art home-path-art-code"
                aria-hidden="true"
              >
                <span>&lt;/&gt;</span>
              </div>
              <h3>Web development</h3>
              <p>Explore the building blocks behind the websites you use.</p>
              <a href="/create-account">
                Explore this path <span aria-hidden="true">→</span>
              </a>
            </article>
            <article className="home-path-card home-path-peach">
              <span className="home-path-number">02 / DISCOVER</span>
              <div
                className="home-path-art home-path-art-data"
                aria-hidden="true"
              >
                <span />
                <span />
                <span />
              </div>
              <h3>Data &amp; digital skills</h3>
              <p>Build confidence with the tools and ideas shaping our world.</p>
              <a href="/create-account">
                Explore this path <span aria-hidden="true">→</span>
              </a>
            </article>
            <article className="home-path-card home-path-lilac">
              <span className="home-path-number">03 / GROW</span>
              <div
                className="home-path-art home-path-art-focus"
                aria-hidden="true"
              >
                <span>+</span>
              </div>
              <h3>Learning &amp; productivity</h3>
              <p>Find practical ways to focus, plan, and make progress.</p>
              <a href="/create-account">
                Explore this path <span aria-hidden="true">→</span>
              </a>
            </article>
          </div>
        </section>

        <section className="home-about" id="about">
          <div className="home-about-inner">
            <p className="home-kicker">A LITTLE PROGRESS ADDS UP</p>
            <h2>
              Your goals.
              <br />
              Your pace.
              <br />
              <span>Your kind of progress.</span>
            </h2>
            <p>
              Edu is a welcoming place to keep curiosity moving. Choose what
              matters to you, take the next small step, and come back whenever
              you are ready.
            </p>
            <a className="btn btn-primary" href="/create-account">
              Create your account
            </a>
          </div>
          <div className="home-about-decoration" aria-hidden="true">
            <span>keep</span>
            <strong>growing</strong>
          </div>
        </section>

        <section className="home-final-cta" id="contact">
          <p className="home-kicker">READY WHEN YOU ARE</p>
          <h2>Curiosity can take you places.</h2>
          <p>Choose a path and make today the first day of something new.</p>
          <a className="btn btn-primary" href="/create-account">
            Get started
          </a>
        </section>
      </main>
      <footer className="home-footer">
        <a className="navbar-logo" href="/">
          edu<span>.</span>
        </a>
        <p>Make learning part of your life.</p>
        <span>© {new Date().getFullYear()} Edu</span>
      </footer>
    </div>
  );
}

export default Home;