import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import auseLogo from '../assets/ause-logo.png';

const PublicNavbar = ({ transparent = false }) => {
  const { user } = useAuth();
  const { pathname } = useLocation();

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'technician'
        ? '/technician/dashboard'
        : '/customer/dashboard';

  const navLinkClass = transparent
    ? 'text-white/80 hover:text-white'
    : 'text-slate-600 hover:text-blue-600';

  return (
    <header
      className={`sticky top-0 z-30 border-b transition-all duration-300 ${
        transparent
          ? 'border-transparent bg-transparent'
          : 'border-slate-200/70 bg-white/90 shadow-xs backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-3 sm:px-6 md:grid md:grid-cols-3">
        {/* Left: Brand Logo */}
        <div className="shrink-0 md:justify-self-start">
          <Link to="/" className="flex items-center gap-2">
            {auseLogo && (
              <img
                src={auseLogo}
                alt="AUSE Logo"
                className={`h-8 w-auto object-contain transition sm:h-9 ${
                  transparent ? 'brightness-0 invert' : ''
                }`}
              />
            )}
            <span
              className={`text-lg font-black tracking-tight transition-colors sm:text-xl ${
                transparent ? 'text-white' : 'text-slate-950'
              }`}
            >
              AUSE
            </span>
          </Link>
        </div>

        {/* Center: Clean Navigation Links */}
        <nav className="hidden items-center justify-center gap-7 md:flex">
          <Link
            to="/#services"
            className={`text-sm font-semibold transition ${navLinkClass}`}
          >
            Services
          </Link>
          <Link
            to="/#process"
            className={`text-sm font-semibold transition ${navLinkClass}`}
          >
            Process
          </Link>
          <Link
            to="/#contact"
            className={`text-sm font-semibold transition ${navLinkClass}`}
          >
            Contact
          </Link>
          {!user && (
            <Link
              to="/login"
              className={`text-sm font-bold transition ${
                transparent
                  ? 'text-white hover:text-cyan-300'
                  : pathname === '/login'
                    ? 'text-blue-600'
                    : 'text-slate-900 hover:text-blue-600'
              }`}
            >
              Sign In
            </Link>
          )}
        </nav>

        {/* Right: Primary Gradient Action Button */}
        <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2">
          {!user && (
            <Link
              to="/login"
              className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-xs font-bold transition sm:px-3 sm:py-2 sm:text-sm md:hidden ${
                transparent
                  ? 'text-white hover:bg-white/10'
                  : pathname === '/login'
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Sign In
            </Link>
          )}
          <Link
            to={user ? dashboardPath : '/register'}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl bg-linear-to-r from-blue-600 to-cyan-500 px-2.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:from-blue-700 hover:to-cyan-600 sm:gap-1.5 sm:px-4 sm:py-2 sm:text-sm"
          >
            {user ? 'Dashboard' : 'Book Now!'}
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </Link>
        </div>
      </div>
    </header>
  );
};

export default PublicNavbar;