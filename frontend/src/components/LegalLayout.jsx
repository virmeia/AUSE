import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import PublicNavbar from './PublicNavbar';

const PAGE_CSS = `
  html { scroll-behavior: smooth; }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
`;

/* Highlighted key point inside a section */
export const Callout = ({ children }) => (
  <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm leading-relaxed text-blue-950">
    {children}
  </div>
);

/**
 * sections: [{ id, title, content }]   (define it outside the component so it stays stable)
 * related:  { to, label }              (link to the other legal page)
 */
const LegalLayout = ({ icon: Icon, eyebrow, title, intro, effective, updated, sections, related }) => {
  const [active, setActive] = useState(sections[0]?.id);

  // Highlight the table-of-contents entry for the section being read
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-20% 0px -65% 0px' }
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [sections]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <style>{PAGE_CSS}</style>

      <PublicNavbar />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-blue-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        {/* Title card */}
        <header className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-blue-600 to-cyan-500 text-white shadow-xs">
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-blue-600">{eyebrow}</p>
              <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                {title}
              </h1>
              <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-500">{intro}</p>
              <p className="mt-4 inline-flex flex-wrap gap-x-4 gap-y-1 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-600">
                <span>Effective: {effective}</span>
                <span>Last updated: {updated}</span>
              </p>
            </div>
          </div>
        </header>

        {/* Mobile table of contents */}
        <details className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:hidden">
          <summary className="cursor-pointer text-sm font-bold text-slate-900">On this page</summary>
          <ol className="mt-3 space-y-2 text-sm">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-slate-600 hover:text-blue-600">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ol>
        </details>

        <div className="mt-8 grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
          {/* Desktop table of contents */}
          <aside className="hidden lg:block">
            <nav className="sticky top-24 text-sm" aria-label="On this page">
              <p className="mb-3 font-bold text-slate-900">On this page</p>
              <ol className="border-l border-slate-200">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className={`-ml-px block border-l-2 py-1.5 pl-4 transition ${
                        active === s.id
                          ? 'border-blue-600 font-semibold text-blue-600'
                          : 'border-transparent text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>

          {/* Document body */}
          <article className="flex flex-col gap-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
            {sections.map((s, i) => (
              <section
                key={s.id}
                id={s.id}
                className={`scroll-mt-24 ${i > 0 ? 'border-t border-slate-100 pt-8' : ''}`}
              >
                <h2 className="flex items-center gap-3 text-lg font-bold text-slate-950">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-extrabold text-blue-600">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {s.title}
                </h2>
                <div className="mt-3 space-y-3 text-[15px] leading-7 text-slate-600">{s.content}</div>
              </section>
            ))}
          </article>
        </div>

        {/* Footer card */}
        <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-slate-900">Questions about this document?</p>
            <p className="mt-1 text-sm text-slate-500">
              Email us at{' '}
              <a
                href="mailto:support@ause-repair.ph"
                className="font-semibold text-blue-600 hover:underline"
              >
                support@ause-repair.ph
              </a>
            </p>
          </div>
          {related && (
            <Link
              to={related.to}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-linear-to-r from-blue-600 to-cyan-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:from-blue-700 hover:to-cyan-600"
            >
              {related.label}
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </main>
    </div>
  );
};

export default LegalLayout;