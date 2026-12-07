"use client";

import Link from "next/link";
import { useState } from "react";

export function LandingHeader() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="nav-sentinel" aria-hidden="true" />
      <header className="landing-header">
        <div className="landing-nav-wrap">
          <Link className="landing-brand" href="/" aria-label="Learning Quest home"><span className="landing-mark">✦</span><span>Learning <strong>Quest</strong></span></Link>
          <button className="landing-menu-toggle" type="button" onClick={() => setOpen(!open)} aria-label={open ? "Close navigation menu" : "Open navigation menu"} aria-expanded={open}>☰</button>
          <nav className={`landing-nav ${open ? "is-open" : ""}`} aria-label="Main navigation">
            <a href="#features" onClick={() => setOpen(false)}>Features</a><a href="#how-it-works" onClick={() => setOpen(false)}>How it works</a><a href="#explore" onClick={() => setOpen(false)}>Explore</a><a href="#pricing" onClick={() => setOpen(false)}>Pricing</a>
          </nav>
          <div className="landing-nav-actions"><Link className="nav-login" href="/auth?mode=login">Log in</Link><Link className="button button-small button-primary" href="/auth?mode=signup">Get started <span aria-hidden="true">→</span></Link></div>
        </div>
      </header>
    </>
  );
}
