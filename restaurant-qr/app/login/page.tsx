
import Link from "next/link";

export default function Page() {
  return (
    <main className="staff-login-page">
      <header className="staff-login-header">
        <Link className="staff-login-brand" href="/">
          <span className="staff-brand-mark" aria-hidden="true">H</span>
          <span>Himalayan <small>RESTAURANT · NEPAL</small></span>
        </Link>
        <Link className="staff-login-back" href="/">Back to restaurant</Link>
      </header>

      <section className="staff-login-layout" aria-labelledby="staff-login-title">
        <div className="staff-login-message">
          <p className="staff-kicker">RESTAURANT OPERATIONS</p>
          <h1 id="staff-login-title">A smoother service starts here.</h1>
          <p>Manage table orders, confirm requests, and keep the kitchen up to date.</p>
          <div className="staff-login-steps" aria-label="Staff workflow">
            <span><b>01</b> Review new orders</span>
            <span><b>02</b> Confirm the table</span>
            <span><b>03</b> Update kitchen progress</span>
          </div>
        </div>

        <div className="staff-login-card">
          <p className="staff-login-eyebrow">STAFF ACCESS</p>
          <h2>Welcome back</h2>
          <p className="staff-login-description">Sign in with your restaurant staff account.</p>
          <form className="staff-login-form" action="/api/login" method="POST">
            <label htmlFor="username">Username</label>
            <input autoComplete="username" type="text" name="username" id="username" placeholder="Enter your username" required />
            <label htmlFor="password">Password</label>
            <input autoComplete="current-password" type="password" name="password" id="password" placeholder="Enter your password" required />
            <button type="submit">Sign in to dashboard <span aria-hidden="true">→</span></button>
          </form>
          <p className="staff-login-security">Staff access is restricted to authorized restaurant accounts.</p>
        </div>
      </section>
      <footer className="staff-login-footer">Himalayan Restaurant <span>·</span> Staff sign in</footer>
    </main>
  );
}
