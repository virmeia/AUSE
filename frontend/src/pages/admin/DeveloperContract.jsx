import { Scale, Wrench, FileDown, CheckCircle2 } from 'lucide-react';
import Layout from '../../components/Layout';

const DeveloperContract = () => {
  return (
    <Layout>
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          html,
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `}</style>

      <div className="mx-auto max-w-4xl space-y-6 print:max-w-none print:space-y-0">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
              System Development Contract
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Formal software development, deployment, and system turnover agreement for AUSE.
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-linear-to-r from-blue-700 to-blue-500 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:from-blue-800 hover:to-blue-600"
          >
            <FileDown className="h-4 w-4" />
            Export PDF
          </button>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10 print:flex print:min-h-[275mm] print:flex-col print:justify-between print:rounded-none print:border-0 print:px-4 print:py-3 print:shadow-none">
          <div>
            {/* Document Header */}
            <div className="flex items-center gap-3 border-b border-slate-200 pb-6 print:pb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white print:h-10 print:w-10 print:rounded-xl">
                <Scale className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-600 print:text-[11px]">
                  Internal Governance &amp; Legal Record
                </p>
                <h2 className="text-xl font-extrabold text-slate-950 sm:text-2xl print:text-xl">
                  Software Development &amp; System Turnover Agreement
                </h2>
              </div>
            </div>

            {/* Body Clauses */}
            <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-700 print:mt-4 print:space-y-4 print:text-[12.5px] print:leading-relaxed">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-950 print:p-3 print:text-[11.5px]">
                <strong>Contract Reference No.:</strong> AUSE-DEV-2026-001 •{' '}
                <strong>Governing Jurisdiction:</strong> Caloocan City, Metro Manila, Republic of the Philippines
              </div>

              <p>
                This <strong>Software Development and System Turnover Agreement</strong>{' '}
                (&ldquo;Agreement&rdquo;) is formally executed on <strong>November 30, 2026</strong>,
                by and between:
              </p>

              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs sm:grid-cols-2 print:grid-cols-2 print:gap-4 print:p-3.5 print:text-[11.5px]">
                <div>
                  <span className="font-bold uppercase text-slate-400">Client Organization</span>
                  <p className="mt-1 text-sm font-extrabold text-slate-950 print:text-xs">
                    AUSE Home Appliance Services Corp.
                  </p>
                  <p className="text-slate-600">
                    128 Rizal Avenue Extension, Grace Park, Caloocan City, Metro Manila
                  </p>
                </div>
                <div>
                  <span className="font-bold uppercase text-slate-400">
                    Lead System Developer
                  </span>
                  <p className="mt-1 text-sm font-extrabold text-slate-950 print:text-xs">
                    May T. Corto
                  </p>
                  <p className="text-slate-600">
                    Full-Stack Software &amp; Systems Developer (React, Node.js, Express &amp; MySQL)
                  </p>
                </div>
              </div>

              <section className="space-y-2 print:space-y-1.5">
                <h3 className="text-base font-extrabold text-slate-950 print:text-sm">
                  Article I — Scope of Work &amp; System Deliverables
                </h3>
                <p>
                  The Developer agrees to architect, build, test, and turn over the{' '}
                  <strong>AUSE Appliance Repair Management System</strong>, encompassing:
                </p>
                <ul className="ml-5 list-disc space-y-1 text-slate-600 print:space-y-1">
                  <li>
                    Role-Based Customer, Technician, and Administrator Web Portals secured with JWT authentication.
                  </li>
                  <li>
                    Repair ticket creation with appliance photo uploads, itemized quotations, technician dispatch/rescheduling, and field job tracking.
                  </li>
                  <li>
                    Billing and payment ledger supporting Cash, GCash, Maya, and Bank Transfer, including downloadable PDF receipts.
                  </li>
                  <li>
                    Administrative analytics dashboard, filterable CSV/PDF reporting, and chronological system audit logs.
                  </li>
                </ul>
              </section>

              <section className="space-y-2 print:space-y-1.5">
                <h3 className="text-base font-extrabold text-slate-950 print:text-sm">
                  Article II — Intellectual Property &amp; Turnover
                </h3>
                <p>
                  Upon formal system acceptance and turnover, operational rights to the deployed AUSE
                  application and database schema (<code>ause_db</code>) are transferred to{' '}
                  <strong>AUSE Home Appliance Services Corp.</strong>, while <strong>May T. Corto</strong>{' '}
                  retains full authorship and portfolio rights as the system developer.
                </p>
              </section>

              <section className="space-y-2 print:space-y-1.5">
                <h3 className="text-base font-extrabold text-slate-950 print:text-sm">
                  Article III — Confidentiality, Maintenance &amp; Support
                </h3>
                <p>
                  Both parties shall safeguard customer personal data, billing records, and system
                  credentials in accordance with applicable data privacy standards. The Developer
                  provides a <strong>sixty (60)-day post-turnover support period</strong> for defect
                  remediation, stability patches, and operational handover guidance.
                </p>
              </section>

              <section className="space-y-2 print:space-y-1.5">
                <h3 className="text-base font-extrabold text-slate-950 print:text-sm">
                  Article IV — Acceptance &amp; Entire Agreement
                </h3>
                <p>
                  This Agreement constitutes the complete understanding between the Client and the
                  Developer regarding the delivery of the AUSE platform and supersedes prior informal
                  specifications. Any subsequent feature expansion shall be covered by a separate
                  written scope of work.
                </p>
              </section>
            </div>
          </div>

          {/* Signature Blocks Anchored at Bottom of Page */}
          <div className="mt-8 grid grid-cols-1 gap-8 border-t border-slate-200 pt-6 sm:grid-cols-2 print:mt-6 print:grid-cols-2 print:gap-8 print:pt-5">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-400 print:text-[11px]">
                Authorized Client Representative:
              </p>
              <div className="mt-8 flex items-center gap-1.5 border-b border-slate-400 pb-1.5 font-extrabold text-slate-950 print:mt-10 print:text-sm">
                <Wrench className="h-4 w-4 text-blue-600" />
                Engr. Raoul V. Riego
              </div>
              <p className="mt-1 text-xs text-slate-500 print:text-[11px]">
                Operations Director, AUSE Home Appliance Services Corp.
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase text-slate-400 print:text-[11px]">
                System Developer:
              </p>
              <div className="mt-8 flex items-center gap-1.5 border-b border-slate-400 pb-1.5 font-extrabold text-slate-950 print:mt-10 print:text-sm">
                <CheckCircle2 className="h-4 w-4 text-blue-600" />
                May T. Corto
              </div>
              <p className="mt-1 text-xs text-slate-500 print:text-[11px]">
                Lead Full-Stack Developer, AUSE System
              </p>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default DeveloperContract;