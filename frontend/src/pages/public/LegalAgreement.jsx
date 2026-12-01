import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import LegalLayout, { Callout } from '../../components/LegalLayout';

const linkCls = 'font-semibold text-blue-600 hover:underline';
const listCls = 'list-disc space-y-1.5 pl-5';

const SECTIONS = [
  {
    id: 'acceptance',
    title: 'Acceptance of Terms',
    content: (
      <p>
        By registering an account or submitting a home-appliance repair request through the{' '}
        <strong>AUSE (Appliance Utility Service & Engagement)</strong> platform, you agree to be
        bound by these Terms & Conditions and our{' '}
        <Link to="/privacy" className={linkCls}>
          Data Privacy Notice
        </Link>
        .
      </p>
    ),
  },
  {
    id: 'quotations',
    title: 'Diagnosis & Repair Quotations',
    content: (
      <>
        <p>
          All repair requests undergo an initial technical review. Where physical inspection is
          required, an on-site diagnostic fee (starting at ₱350) applies.
        </p>
        <Callout>
          <strong>No repair work is billed without your explicit digital approval</strong> of the
          posted quotation.
        </Callout>
      </>
    ),
  },
  {
    id: 'scheduling',
    title: 'Home-Service Scheduling & Cancellations',
    content: (
      <ul className={listCls}>
        <li>
          You may cancel a repair request at no charge while its status remains{' '}
          <strong>Pending</strong>.
        </li>
        <li>
          Once a quotation is approved and a technician visit is scheduled, please notify AUSE at
          least four (4) hours before the appointed arrival window if you need to reschedule.
        </li>
      </ul>
    ),
  },
  {
    id: 'billing',
    title: 'Billing, Payment & 30-Day Service Warranty',
    content: (
      <>
        <p>
          Payments may be settled via Cash, GCash, Maya, or Bank Transfer upon completion of the
          service.
        </p>
        <p>
          All completed repairs carry a <strong>30-day workmanship warranty</strong> covering the
          specific issue serviced. The warranty does not cover damage caused by:
        </p>
        <ul className={listCls}>
          <li>Power surges</li>
          <li>Misuse</li>
          <li>Third-party tampering</li>
        </ul>
      </>
    ),
  },
  {
    id: 'privacy',
    title: 'Data Privacy & Activity Logging',
    content: (
      <p>
        Customer contact details, addresses, and uploaded appliance photos are used strictly for
        service dispatch, quotation records, and billing verification, in compliance with the
        Philippine Data Privacy Act of 2012 (RA 10173). Read the full{' '}
        <Link to="/privacy" className={linkCls}>
          Data Privacy Notice
        </Link>{' '}
        to see what we collect, why, and how to exercise your rights.
      </p>
    ),
  },
  {
    id: 'responsibilities',
    title: 'Customer Responsibilities',
    content: (
      <ul className={listCls}>
        <li>Provide accurate contact details, service address, and appliance information.</li>
        <li>Make sure the appliance and a safe working area are accessible during the scheduled visit.</li>
        <li>
          Keep your login credentials confidential, and tell us right away if you suspect your
          account was used without your permission.
        </li>
      </ul>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to These Terms',
    content: (
      <p>
        We may update these Terms from time to time. The &ldquo;Last updated&rdquo; date at the top
        of this page shows the latest version. By continuing to use AUSE after an update, you agree
        to the revised Terms.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'Contact Us',
    content: (
      <p>
        For questions about these Terms, reach AUSE at support@ause-repair.ph, (02) 8555-0194 /
        +63 917 555 0194, Grace Park, Caloocan City, Metro Manila. Office hours are Mon–Sat,
        8:00 AM–5:00 PM.
      </p>
    ),
  },
];

const LegalAgreement = () => (
  <LegalLayout
    icon={FileText}
    eyebrow="AUSE Home Appliance Services"
    title="Terms & Conditions and Customer Service Agreement"
    intro="Please read these terms before booking a repair. They explain how quotations, scheduling, billing, and warranty work."
    effective="November 1, 2026"
    updated="November 2026"
    sections={SECTIONS}
    related={{ to: '/privacy', label: 'Read the Data Privacy Notice' }}
  />
);

export default LegalAgreement;