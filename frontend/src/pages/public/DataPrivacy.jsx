import { ShieldCheck } from 'lucide-react';
import LegalLayout, { Callout } from '../../components/LegalLayout';

const listCls = 'list-disc space-y-1.5 pl-5';

const DATA_ROWS = [
  [
    'Account details',
    'Full name, email address, mobile number, home service address, and your password (used only to sign you in).',
  ],
  [
    'Service requests',
    'Appliance type and details, issue description, preferred schedule, and any appliance photos you upload.',
  ],
  [
    'Quotations & billing',
    'Diagnosis, quotation approvals, payment method and status, and your service and warranty history.',
  ],
  [
    'Messages & feedback',
    'The name, email, and message you send through the contact form, plus any rating or review you leave.',
  ],
  [
    'Activity logs',
    'Records of key actions such as sign-ins, request submissions, quotation approvals, and status changes.',
  ],
];

const RIGHTS = [
  ['Be informed', 'Know how your personal data is collected, used, and shared.'],
  ['Object', 'Refuse processing of your data, including any further processing we have not told you about.'],
  ['Access', 'Ask for a copy of the personal data we hold about you.'],
  ['Rectify', 'Correct data that is inaccurate or outdated.'],
  ['Erasure or blocking', 'Ask us to remove or block data that is false, unlawfully obtained, or no longer needed.'],
  ['Data portability', 'Get your data in a common electronic format you can reuse.'],
  ['Damages', 'Claim compensation if you suffer harm from the misuse of your data.'],
  ['Complain', 'File a complaint with the National Privacy Commission.'],
];

const SECTIONS = [
  {
    id: 'scope',
    title: 'Who We Are & What This Covers',
    content: (
      <>
        <p>
          This notice explains how <strong>AUSE (Appliance Utility Service & Engagement)</strong>{' '}
          collects, uses, shares, and protects your personal data when you use our website and
          service portal. We process personal data in line with the Data Privacy Act of 2012
          (Republic Act No. 10173), its Implementing Rules and Regulations, and the issuances of
          the National Privacy Commission (NPC).
        </p>
        <Callout>
          <strong>In short:</strong> we collect only what we need to book, quote, and complete your
          repair, and we do not sell your personal data.
        </Callout>
      </>
    ),
  },
  {
    id: 'collect',
    title: 'Personal Data We Collect',
    content: (
      <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {DATA_ROWS.map(([label, text]) => (
          <div key={label} className="grid gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4">
            <dt className="text-sm font-semibold text-slate-900">{label}</dt>
            <dd className="text-sm sm:col-span-2">{text}</dd>
          </div>
        ))}
      </dl>
    ),
  },
  {
    id: 'use',
    title: 'Why We Use Your Data',
    content: (
      <>
        <ul className={listCls}>
          <li>Create and manage your account.</li>
          <li>Review repair requests, prepare quotations, and schedule technician visits.</li>
          <li>Bill, verify payments, and honor the 30-day service warranty.</li>
          <li>Send service updates and respond to your inquiries.</li>
          <li>Keep activity logs for security, audit, and dispute resolution.</li>
        </ul>
        <p>
          We process your data based on your consent, to carry out the service you asked for, and
          to comply with legal obligations. We use it only for these purposes.
        </p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Who Can See Your Data',
    content: (
      <>
        <p>
          Authorized AUSE administrators and staff handle accounts, quotations, and billing. The
          technician assigned to your request receives the details needed to complete the visit,
          such as your name, contact number, address, and appliance information.
        </p>
        <p>
          We do not sell your data or share it for third-party advertising. We disclose personal
          data only when required by law, a court order, or a lawful request from a government
          agency, or to protect people&apos;s rights and safety.
        </p>
      </>
    ),
  },
  {
    id: 'reviews',
    title: 'Public Reviews & Feedback',
    content: (
      <p>
        Verified repair reviews and feedback you send through the contact form may be shown on the
        AUSE website. Feedback appears only after an administrator publishes it. A published item
        shows your name, rating, and comment, never your email, phone number, or address. To have
        a published review edited or removed, contact us.
      </p>
    ),
  },
  {
    id: 'retention',
    title: 'How Long We Keep Your Data',
    content: (
      <p>
        We keep personal data only as long as needed for the purposes above: while your account is
        active, through the warranty period, and as required for billing, accounting, or legal
        purposes. After that, we securely delete or anonymize it.
      </p>
    ),
  },
  {
    id: 'security',
    title: 'How We Protect Your Data',
    content: (
      <>
        <p>
          We use reasonable organizational, physical, and technical measures to protect your data
          from unauthorized access, loss, or misuse, including password-protected accounts and
          role-based access for customers, technicians, and administrators.
        </p>
        <p>
          No online system is completely secure, so please keep your login details private. If a
          personal data breach affects you, we will notify you and the NPC as required by law.
        </p>
      </>
    ),
  },
  {
    id: 'rights',
    title: 'Your Rights Under RA 10173',
    content: (
      <>
        <div className="grid gap-3 sm:grid-cols-2">
          {RIGHTS.map(([label, text]) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-bold text-slate-900">{label}</p>
              <p className="mt-1 text-sm leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
        <p>
          To use any of these rights, contact us using the details below. We may ask you to verify
          your identity first. Some rights can be limited as allowed by law, for example for
          records we must keep for billing.
        </p>
      </>
    ),
  },
  {
    id: 'contact',
    title: 'Contact & Complaints',
    content: (
      <>
        <p>
          For privacy questions or requests, email support@ause-repair.ph, call (02) 8555-0194 /
          +63 917 555 0194, or write to us at Grace Park, Caloocan City, Metro Manila.
        </p>
        <p>
          If you believe your rights were violated and we did not resolve your concern, you may
          file a complaint with the National Privacy Commission at{' '}
          <a
            href="https://privacy.gov.ph"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-blue-600 hover:underline"
          >
            privacy.gov.ph
          </a>
          .
        </p>
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to This Notice',
    content: (
      <p>
        We may update this notice from time to time. The &ldquo;Last updated&rdquo; date at the top
        shows the latest version, and we will announce significant changes on our website.
      </p>
    ),
  },
];

const DataPrivacy = () => (
  <LegalLayout
    icon={ShieldCheck}
    eyebrow="AUSE Home Appliance Services"
    title="Data Privacy Notice"
    intro="How AUSE collects, uses, and protects your personal data under the Data Privacy Act of 2012."
    effective="November 1, 2026"
    updated="November 2026"
    sections={SECTIONS}
    related={{ to: '/legal', label: 'Read the Terms & Conditions' }}
  />
);

export default DataPrivacy;