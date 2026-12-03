import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Snowflake,
  ShieldCheck,
  WashingMachine,
  Microwave,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  CalendarCheck,
  Sparkles,
  Mail,
  Phone,
  MapPin,
  Clock,
  Star,
  Loader2,
  ArrowUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import auseLogo from '../../assets/ause-logo.png';
import landingPageBg from '../../assets/landingpage-bg.png';
import repairman from '../../assets/repairman.png';
import api from '../../api/axios';

/* ── Page-level CSS (smooth anchor scroll + reviews marquee) ───── */
const PAGE_CSS = `
  html { scroll-behavior: smooth; }
  @keyframes ause-marquee {
    from { transform: translateX(0); }
    to   { transform: translateX(-50%); }
  }
  .ause-marquee-track { animation: ause-marquee 50s linear infinite; }
  .ause-marquee:hover .ause-marquee-track,
  .ause-marquee:focus-within .ause-marquee-track { animation-play-state: paused; }
  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior: auto; }
    .ause-marquee-track { animation: none; }
    .ause-marquee { overflow-x: auto; }
  }
`;

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15 sm:text-sm';

/* ── Subtle Fade-Up Scroll Animation ───────────────────────────── */
const Reveal = ({ children, delay = 0, className = '' }) => {
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  );
};

/* ── Single review card (used by marquee + static layout) ──────── */
const ReviewCard = ({ item, className = '' }) => (
  <figure
    className={`flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-6 shadow-sm ${className}`}
  >
    <div>
      <div className="flex items-center gap-1" aria-label={`${item.rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={`h-4 w-4 ${
              n <= item.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
            }`}
          />
        ))}
      </div>
      <blockquote className="mt-3 line-clamp-5 text-sm leading-relaxed text-slate-600">
        &ldquo;{item.comment}&rdquo;
      </blockquote>
    </div>
    <figcaption className="mt-4 border-t border-slate-100 pt-3">
      <p className="text-sm font-bold text-slate-900">{item.name}</p>
      <p className="text-xs text-slate-500">{item.badge}</p>
    </figcaption>
  </figure>
);

const CONTACT_ITEMS = [
  { icon: Phone, label: 'Phone', text: '(02) 8555-0194 / +63 917 555 0194', href: 'tel:+639175550194' },
  { icon: Mail, label: 'Email', text: 'support@ause-repair.ph', href: 'mailto:support@ause-repair.ph' },
  { icon: MapPin, label: 'Address', text: 'Grace Park, Caloocan City, Metro Manila' },
  { icon: Clock, label: 'Hours', text: 'Mon – Sat, 8:00 AM – 5:00 PM' },
];

const ContactRow = ({ icon: Icon, label, text, href }) => {
  const inner = (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-cyan-300 ring-1 ring-white/15 transition group-hover:bg-white/20">
        <Icon className="h-4 w-4" />
      </span>
      <span>
        <span className="block text-xs text-blue-200">{label}</span>
        <span className="block text-sm font-semibold text-white">{text}</span>
      </span>
    </>
  );
  return href ? (
    <a href={href} className="group flex items-center gap-3">
      {inner}
    </a>
  ) : (
    <div className="group flex items-center gap-3">{inner}</div>
  );
};

const SERVICES = [
  {
    name: 'Air Conditioners',
    desc: 'Cooling diagnostics, cleaning, freon recharge, and compressor care.',
    icon: Snowflake,
  },
  {
    name: 'Refrigerators',
    desc: 'Inverter cooling issues, thermostat calibration, and relay replacement.',
    icon: ShieldCheck,
  },
  {
    name: 'Washing Machines',
    desc: 'Spin, drainage, motor, and digital control board troubleshooting.',
    icon: WashingMachine,
  },
  {
    name: 'Microwaves & Fans',
    desc: 'Heating element, oscillation, motor, and power board repairs.',
    icon: Microwave,
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Submit Request',
    desc: 'Pick your appliance, describe the issue, and choose a preferred date.',
    tags: ['Pick appliance', 'Choose a date'],
    icon: ClipboardList,
  },
  {
    num: '02',
    title: 'Approve Quote',
    desc: 'Review an itemized diagnosis and cost estimate online before we start.',
    tags: ['Itemized diagnosis', 'Cost estimate'],
    icon: FileCheck2,
  },
  {
    num: '03',
    title: 'Doorstep Repair',
    desc: 'Confirmed arrival window with transparent billing and 30-day warranty.',
    tags: ['Arrival window', '30-day warranty'],
    icon: CalendarCheck,
  },
];

const LandingPage = () => {
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiry, setInquiry] = useState({
    name: '',
    email: '',
    category: 'Inquiry',
    rating: 5,
    message: '',
  });
  const [consent, setConsent] = useState(false);
  const [inquiryError, setInquiryError] = useState('');
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [publishedFeedback, setPublishedFeedback] = useState([]);

  useEffect(() => {
    api
      .get('/reviews/public')
      .then((res) => setReviews(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});

    api
      .get('/inquiries/published')
      .then((res) => setPublishedFeedback(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Header: transparent over the hero, turns solid once the page scrolls
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      setShowTop(window.scrollY > 600);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'technician'
        ? '/technician/dashboard'
        : '/customer/dashboard';

  const handleInquirySubmit = async (e) => {
    e.preventDefault();
    setInquiryError('');
    setSendingInquiry(true);
    try {
      await api.post('/inquiries', inquiry);
      setInquirySent(true);
      setInquiry({ name: '', email: '', category: 'Inquiry', rating: 5, message: '' });
      setConsent(false);
    } catch (err) {
      setInquiryError(err.response?.data?.message || 'Unable to send message right now.');
    } finally {
      setSendingInquiry(false);
    }
  };

  // Merge verified repair reviews + admin-published feedback for the public showcase
  const publicTestimonials = [
    ...reviews.map((rv) => ({
      id: `review-${rv.review_id}`,
      name: rv.customer_name,
      rating: rv.rating,
      comment: rv.comment || 'Great service and prompt repair!',
      badge: `Verified ${rv.appliance_type} Repair`,
    })),
    ...publishedFeedback.map((fb) => ({
      id: `feedback-${fb.inquiry_id}`,
      name: fb.sender_name,
      rating: fb.rating || 5,
      comment: fb.message,
      badge: 'Verified Customer Feedback',
    })),
  ];

  // Marquee needs enough cards to fill a wide screen; with 1-2 reviews a static layout looks better
  const useMarquee = publicTestimonials.length >= 3;
  const marqueeBase = useMarquee
    ? Array.from({ length: Math.ceil(8 / publicTestimonials.length) }, () => publicTestimonials).flat()
    : [];

  const navLink = scrolled
    ? 'text-slate-600 hover:text-blue-600'
    : 'text-white/80 hover:text-white';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 selection:bg-cyan-100 selection:text-blue-950">
      <style>{PAGE_CSS}</style>

      {/* ── Back to top (appears after scrolling) ───────────────── */}
      <button
        type="button"
        aria-label="Back to top"
        aria-hidden={!showTop}
        tabIndex={showTop ? 0 : -1}
        onClick={() =>
          window.scrollTo({
            top: 0,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'auto'
              : 'smooth',
          })
        }
        className={`fixed bottom-6 right-6 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-linear-to-r from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-600/30 transition-all duration-300 hover:-translate-y-0.5 ${
          showTop ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <ArrowUp className="h-5 w-5" />
      </button>

      {/* ── Navbar: transparent on hero, solid on scroll ───────── */}
      <header
        className={`fixed inset-x-0 top-0 z-30 border-b transition-all duration-300 ${
          scrolled
            ? 'border-slate-200/70 bg-white/90 shadow-sm backdrop-blur-md'
            : 'border-transparent bg-transparent'
        }`}
      >
        <div className="mx-auto grid max-w-6xl grid-cols-2 items-center px-4 py-3.5 sm:px-6 md:grid-cols-3">
          {/* Left: Brand Logo */}
          <div className="justify-self-start">
            <Link to="/" className="flex items-center gap-2.5">
              <img
                src={auseLogo}
                alt="AUSE Logo"
                className={`h-9 w-auto object-contain transition ${
                  scrolled ? '' : 'brightness-0 invert'
                }`}
              />
              <span
                className={`text-xl font-black tracking-tight transition-colors ${
                  scrolled ? 'text-slate-950' : 'text-white'
                }`}
              >
                AUSE
              </span>
            </Link>
          </div>

          {/* Center: Navigation Links */}
          <nav className="hidden items-center justify-center gap-8 md:flex">
            <a href="#services" className={`text-sm font-semibold transition ${navLink}`}>
              Services
            </a>
            <a href="#process" className={`text-sm font-semibold transition ${navLink}`}>
              Process
            </a>
            <a href="#contact" className={`text-sm font-semibold transition ${navLink}`}>
              Contact
            </a>
            {!user && (
              <Link
                to="/login"
                className={`text-sm font-bold transition ${
                  scrolled ? 'text-slate-900 hover:text-blue-600' : 'text-white hover:text-cyan-300'
                }`}
              >
                Sign In
              </Link>
            )}
          </nav>

          {/* Right: Primary Action */}
          <div className="flex items-center justify-end gap-2">
            {!user && (
              <Link
                to="/login"
                className={`rounded-xl px-3 py-2 text-sm font-bold transition md:hidden ${
                  scrolled ? 'text-slate-700 hover:bg-slate-100' : 'text-white hover:bg-white/10'
                }`}
              >
                Sign In
              </Link>
            )}
            <Link
              to={user ? dashboardPath : '/register'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-linear-to-r from-blue-600 to-cyan-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:from-blue-700 hover:to-cyan-600"
            >
              {user ? 'Dashboard' : 'Book Now!'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero (sits under the transparent header) ───────────── */}
      <section className="relative flex min-h-screen items-center overflow-hidden pb-20 pt-28">
        <img
          src={landingPageBg}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-linear-to-r from-slate-950/90 via-blue-950/85 to-cyan-900/75" />

        <div
          className={`relative mx-auto max-w-3xl px-4 text-center transition-all duration-700 ease-out sm:px-6 ${
            mounted ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
          }`}
        >
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 py-1.5 text-xs font-bold text-white shadow-xs backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            Appliance Utility Service & Engagement
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl sm:leading-[1.12]">
            Sirang home appliance? <span className="text-cyan-300">Ipa-AUSE mo na!</span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-blue-100 sm:text-lg">
            Book a home repair online, approve your transparent quote upfront, and track your technician’s visit—all in one place.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={user ? dashboardPath : '/register'}
              className="group inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-blue-600 to-cyan-500 px-7 py-3.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition-all hover:-translate-y-0.5 hover:from-blue-700 hover:to-cyan-600 hover:shadow-lg"
            >
              {user ? 'Open Dashboard' : 'Book a Repair'}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            {!user && (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-7 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-white/20"
              >
                Track Request
              </Link>
            )}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-semibold text-blue-100">
            {['Upfront Quote Approval', 'No Hidden Charges', '30-Day Service Warranty'].map(
              (item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-cyan-300" />
                  {item}
                </span>
              )
            )}
          </div>
        </div>
      </section>

      {/* ── Services ────────────────────────────────────────────── */}
      <section id="services" className="scroll-mt-16 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <div className="mb-10 text-center">
              <p className="text-sm font-semibold text-cyan-600">What we repair</p>
              <h2 className="mt-1.5 text-2xl font-extrabold text-slate-950 sm:text-3xl">
                Essential Home Appliances
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.name} delay={idx * 90}>
                  <div className="group relative h-full overflow-hidden rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-cyan-200 hover:shadow-md">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 text-white shadow-xs transition-transform duration-300 group-hover:scale-105">
                      <Icon className="h-5 w-5" />
                    </div>
                    <Icon className="pointer-events-none absolute -bottom-5 -right-5 h-28 w-28 text-slate-100 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110" />
                    <h3 className="relative mt-5 text-base font-bold text-slate-950">{item.name}</h3>
                    <p className="relative mt-1.5 text-sm leading-relaxed text-slate-500">{item.desc}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Process ─────────────────────────────────────────────── */}
      <section id="process" className="scroll-mt-16 bg-white py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <Reveal>
            <div className="mb-10 text-center">
              <p className="text-sm font-semibold text-blue-600">How it works</p>
              <h2 className="mt-1.5 text-2xl font-extrabold text-slate-950 sm:text-3xl">
                Three Simple Steps
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <Reveal key={step.num} delay={idx * 100} className="h-full">
                  <div className="relative h-full">
                    <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-100 bg-slate-50 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-cyan-200 hover:bg-white hover:shadow-md">
                      <span className="pointer-events-none absolute -right-1 -top-4 select-none text-8xl font-black leading-none text-blue-100/80 transition-colors duration-300 group-hover:text-cyan-100">
                        {step.num}
                      </span>
                      <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-linear-to-br from-blue-600 to-cyan-500 text-white shadow-xs">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="relative mt-5 text-base font-bold text-slate-950">{step.title}</h3>
                      <p className="relative mt-1.5 text-sm leading-relaxed text-slate-500">{step.desc}</p>
                      <div className="relative mt-auto flex flex-wrap gap-2 pt-5">
                        {step.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200"
                          >
                            <CheckCircle2 className="h-3 w-3 text-cyan-600" />
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    {idx < STEPS.length - 1 && (
                      <div
                        aria-hidden="true"
                        className="absolute -right-7 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-blue-600 shadow-sm md:flex"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Reviews: auto-scrolling marquee (pauses on hover) ───── */}
      {publicTestimonials.length > 0 && (
        <section className="overflow-hidden py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Reveal>
              <div className="text-center">
                <p className="text-sm font-semibold text-blue-600">Verified reviews & feedback</p>
                <h2 className="mt-1.5 text-2xl font-extrabold text-slate-950 sm:text-3xl">
                  Trusted by Metro Manila homeowners
                </h2>
              </div>
            </Reveal>
          </div>

          {useMarquee ? (
            <div
              className="ause-marquee mt-10 overflow-hidden"
              style={{
                maskImage:
                  'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
                WebkitMaskImage:
                  'linear-gradient(to right, transparent, black 8%, black 92%, transparent)',
              }}
            >
              <div
                className="ause-marquee-track flex w-max"
                style={{ animationDuration: `${marqueeBase.length * 7}s` }}
              >
                {[0, 1].map((copy) =>
                  marqueeBase.map((item, i) => (
                    <div
                      key={`${copy}-${i}`}
                      className="mr-5 flex w-80 shrink-0"
                      aria-hidden={copy === 1 ? 'true' : undefined}
                    >
                      <ReviewCard item={item} className="w-full" />
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="mx-auto mt-10 flex max-w-6xl flex-wrap justify-center gap-5 px-4 sm:px-6">
              {publicTestimonials.map((item) => (
                <ReviewCard key={item.id} item={item} className="w-full max-w-sm" />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── Contact & Feedback ──────────────────────────────────── */}
      <section id="contact" className="scroll-mt-16 py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <Reveal>
            <div className="grid grid-cols-1 overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm lg:grid-cols-12">
              {/* Left: contact panel */}
              <div className="relative overflow-hidden p-8 text-white sm:p-10 lg:col-span-5">
                <img
                  src={repairman}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 h-full w-full object-cover object-[55%_center]"
                />
                <div className="absolute inset-0 bg-linear-to-t from-slate-950/95 via-blue-950/80 to-blue-950/55" />
                <Microwave className="pointer-events-none absolute -bottom-8 -right-8 h-40 w-40 -rotate-12 text-white/5" />

                <div className="relative flex h-full flex-col justify-between gap-10">
                  <div>
                    <p className="text-sm font-semibold text-cyan-300">Contact</p>
                    <h2 className="mt-1.5 text-2xl font-extrabold">Questions or feedback?</h2>
                    <p className="mt-2 text-sm leading-relaxed text-blue-100">
                      Need help checking if we service your appliance model or area, or want to
                      share feedback on a recent visit? Send us a quick message.
                    </p>
                  </div>
                  <ul className="space-y-4">
                    {CONTACT_ITEMS.map((item) => (
                      <li key={item.label}>
                        <ContactRow {...item} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Right: inquiry / feedback form */}
              <div className="p-8 sm:p-10 lg:col-span-7">
                {inquirySent ? (
                  <div className="flex h-full min-h-72 flex-col items-center justify-center rounded-2xl border border-blue-100 bg-blue-50/50 p-8 text-center">
                    <CheckCircle2 className="h-10 w-10 text-blue-600" />
                    <h3 className="mt-3 text-base font-bold text-slate-950">Message Received</h3>
                    <p className="mt-1 max-w-sm text-sm text-slate-500">
                      Thank you for reaching out. Our team will review your submission shortly.
                    </p>
                    <button
                      type="button"
                      onClick={() => setInquirySent(false)}
                      className="mt-4 text-sm font-bold text-blue-600 hover:underline"
                    >
                      Send another message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleInquirySubmit} className="space-y-4">
                    {/* Segmented control; the rating sits on the same row so the card never jumps */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div
                        role="tablist"
                        aria-label="Message type"
                        className="inline-flex rounded-xl bg-slate-100 p-1"
                      >
                        {['Inquiry', 'Feedback'].map((type) => (
                          <button
                            key={type}
                            type="button"
                            role="tab"
                            aria-selected={inquiry.category === type}
                            onClick={() => setInquiry({ ...inquiry, category: type })}
                            className={`rounded-lg px-3.5 py-1.5 text-sm font-bold transition ${
                              inquiry.category === type
                                ? 'bg-white text-blue-600 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            {type === 'Inquiry' ? 'General Inquiry' : 'Share Feedback'}
                          </button>
                        ))}
                      </div>

                      {inquiry.category === 'Feedback' && (
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-700">Rating</span>
                          <div className="flex items-center" role="group" aria-label="Rating">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                aria-label={`${star} star${star > 1 ? 's' : ''}`}
                                onClick={() => setInquiry({ ...inquiry, rating: star })}
                                className="p-0.5 transition hover:scale-110"
                              >
                                <Star
                                  className={`h-5 w-5 ${
                                    star <= inquiry.rating
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-300'
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="inq-name"
                          className="mb-1.5 block text-sm font-semibold text-slate-700"
                        >
                          Your Name
                        </label>
                        <input
                          id="inq-name"
                          type="text"
                          required
                          autoComplete="name"
                          value={inquiry.name}
                          onChange={(e) => setInquiry({ ...inquiry, name: e.target.value })}
                          placeholder="Juan Dela Cruz"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="inq-email"
                          className="mb-1.5 block text-sm font-semibold text-slate-700"
                        >
                          Email Address
                        </label>
                        <input
                          id="inq-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={inquiry.email}
                          onChange={(e) => setInquiry({ ...inquiry, email: e.target.value })}
                          placeholder="juan@email.com"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="inq-message"
                        className="mb-1.5 block text-sm font-semibold text-slate-700"
                      >
                        {inquiry.category === 'Feedback' ? 'Your Feedback' : 'Your Inquiry'}
                      </label>
                      <textarea
                        id="inq-message"
                        rows={4}
                        required
                        value={inquiry.message}
                        onChange={(e) => setInquiry({ ...inquiry, message: e.target.value })}
                        placeholder={
                          inquiry.category === 'Feedback'
                            ? 'Tell us about your repair experience with AUSE...'
                            : 'Ask about an appliance issue or service coverage...'
                        }
                        className={`${inputCls} resize-none`}
                      />
                    </div>

                    {/* Data privacy consent */}
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
                      <input
                        type="checkbox"
                        required
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-blue-600"
                      />
                      <span>
                        I agree to AUSE collecting and using my name and email to respond to this
                        message, as described in the{' '}
                        <Link
                          to="/privacy"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-blue-600 hover:underline"
                        >
                          Data Privacy Notice
                        </Link>
                        .
                      </span>
                    </label>

                    {inquiryError && (
                      <p className="text-sm font-semibold text-rose-600" role="alert">
                        {inquiryError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={sendingInquiry}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-blue-600 to-cyan-500 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:from-blue-700 hover:to-cyan-600 disabled:opacity-60 sm:w-auto"
                    >
                      {sendingInquiry ? 'Sending...' : 'Send Message'}
                      {sendingInquiry ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4" />
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── CTA Banner (echoes the hero) ────────────────────────── */}
      <section className="pb-20">
        <Reveal>
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-3xl px-6 py-14 text-white shadow-lg shadow-blue-950/20 sm:px-12">
              <img
                src={landingPageBg}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-linear-to-r from-slate-950/95 via-blue-950/85 to-cyan-800/70" />
              <Snowflake className="pointer-events-none absolute -right-8 -top-8 h-48 w-48 rotate-12 text-white/5" />
              <WashingMachine className="pointer-events-none absolute -bottom-10 right-44 hidden h-40 w-40 -rotate-12 text-white/5 md:block" />

              <div className="relative flex flex-col items-center gap-8 text-center md:flex-row md:justify-between md:text-left">
                <div className="max-w-xl">
                  <h2 className="text-2xl font-extrabold sm:text-3xl">
                    Ready to schedule a home visit?
                  </h2>
                  <p className="mt-2.5 text-base text-blue-100">
                    Create your account in seconds and get an upfront repair quotation.
                  </p>
                </div>
                <div className="flex flex-col items-center gap-3 md:items-end">
                  <Link
                    to={user ? dashboardPath : '/register'}
                    className="group inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-slate-950 shadow-sm transition-all hover:-translate-y-0.5 hover:bg-cyan-50"
                  >
                    {user ? 'Go to Dashboard' : 'Get Started'}
                    <ArrowRight className="h-4 w-4 text-blue-600 transition-transform group-hover:translate-x-1" />
                  </Link>
                  {!user && (
                    <Link
                      to="/login"
                      className="text-sm font-semibold text-blue-100 transition hover:text-white"
                    >
                      Already have an account? <span className="underline">Sign in</span>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ── Footer (Explore + Legal + Data Privacy) ─────────────── */}
      <footer className="border-t border-slate-200/70 bg-white pb-8 pt-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-10 text-center sm:grid-cols-2 sm:text-left lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="flex items-center justify-center gap-2 sm:justify-start">
                <img src={auseLogo} alt="" aria-hidden="true" className="h-8 w-auto object-contain" />
                <span className="text-lg font-black tracking-tight text-slate-950">AUSE</span>
              </div>
              <p className="mx-auto mt-3 max-w-xs text-balance text-sm leading-relaxed text-slate-500 sm:mx-0">
                Home appliance repair across Metro Manila, quoted upfront.
              </p>
              <p className="mt-3 inline-flex items-center gap-2 text-sm text-slate-500">
                <MapPin className="h-4 w-4 text-blue-600" />
                Grace Park, Caloocan City
              </p>
            </div>

            <div className="lg:col-span-3">
              <p className="text-sm font-bold text-slate-900">Explore</p>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li><a href="#services" className="transition hover:text-blue-600">Services</a></li>
                <li><a href="#process" className="transition hover:text-blue-600">Process</a></li>
                <li><a href="#contact" className="transition hover:text-blue-600">Contact</a></li>
                {!user && (
                  <li><Link to="/login" className="transition hover:text-blue-600">Sign In</Link></li>
                )}
              </ul>
            </div>

            <div className="lg:col-span-3">
              <p className="text-sm font-bold text-slate-900">Legal</p>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li><Link to="/legal" className="transition hover:text-blue-600">Terms & Conditions</Link></li>
                <li><Link to="/privacy" className="transition hover:text-blue-600">Data Privacy</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>© 2026 AUSE — Appliance Utility Service & Engagement</p>
            <p className="text-center sm:text-right">
              We handle your personal data in line with the Data Privacy Act of 2012 (RA 10173).
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;