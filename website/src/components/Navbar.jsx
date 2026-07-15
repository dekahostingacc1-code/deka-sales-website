import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, LogIn } from 'lucide-react';

const Navbar = () => {
  const [open, setOpen]         = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location                = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setOpen(false); }, [location]);

  const navLinks = [
    { label: 'Products & Services', to: '/products' },
    { label: 'Projects',            to: '/projects'  },
    { label: 'About Us',            to: '/about'     },
    { label: 'Careers',             to: '/careers'   },
    { label: 'Contact',             to: '/contact'   },
  ];

  const isActive = (to) => location.pathname === to;

  return (
    <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300
      ${scrolled ? 'bg-white shadow-md' : 'bg-white border-b border-gray-100'}`}>

      {/* Orange top bar */}
      <div className="h-1.5 bg-orange" />

      <nav className="max-w-6xl mx-auto px-6 flex items-center justify-between h-20">

        {/* Logo */}
        <Link to="/" className="flex items-center gap-4">
          <img
            src="/images/deka-logo.png"
            alt="Deka Sales"
            className="h-12 w-auto object-contain"
          />
          <div className="leading-tight border-l-2 border-gray-200 pl-4">
            <span className="block font-display font-bold text-navy text-xl leading-tight">
              Deka Sales
            </span>
            <span className="block text-sm text-gray-500 font-body leading-tight mt-0.5">
              Repair &amp; Contracting Services
            </span>
          </div>
        </Link>

        {/* Desktop nav links */}
        <ul className="hidden lg:flex items-center gap-8">
          {navLinks.map(l => (
            <li key={l.to}>
              <Link
                to={l.to}
                className={`nav-link-item ${isActive(l.to) ? '!text-navy after:!w-full' : ''}`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Desktop — Employee Login (opens transaction system) */}
        <div className="hidden lg:flex items-center">
          <a
            href={`${import.meta.env.VITE_SYSTEM_URL}/login`}
            target="_blank"
            rel="noreferrer"
            className="btn-login flex items-center gap-2"
          >
            <LogIn size={16} />
            Employee Login
          </a>
        </div>

        {/* Mobile toggle */}
        <button
          className="lg:hidden p-3 text-navy rounded hover:bg-gray-100 transition-colors"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
        >
          {open ? <X size={26} /> : <Menu size={26} />}
        </button>
      </nav>

      {/* Mobile drawer */}
      <div className={`lg:hidden bg-white border-t border-gray-100 overflow-hidden
        transition-all duration-300 ${open ? 'max-h-[500px]' : 'max-h-0'}`}>
        <div className="px-6 py-4 flex flex-col gap-1">
          {navLinks.map(l => (
            <Link
              key={l.to}
              to={l.to}
              className={`px-4 py-4 text-base font-body font-semibold rounded-sm transition-colors
                ${isActive(l.to)
                  ? 'bg-navy text-white'
                  : 'text-gray-700 hover:bg-gray-50 hover:text-navy'
                }`}
            >
              {l.label}
            </Link>
          ))}

          {/* Mobile — Employee Login */}
          <div className="pt-3 mt-2 border-t border-gray-100">
            <a
              href={`${import.meta.env.VITE_SYSTEM_URL}/login`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 border-2 border-navy text-navy
                         font-body font-bold uppercase tracking-wide text-base py-4 rounded-sm
                         hover:bg-navy hover:text-white transition-all duration-200"
            >
              <LogIn size={18} />
              Employee Login
            </a>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
