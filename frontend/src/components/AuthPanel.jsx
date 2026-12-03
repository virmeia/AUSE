import { CheckCircle2, Snowflake, WashingMachine, Wrench } from 'lucide-react';
import repairman from '../assets/repairman.png';

const POINTS = ['Upfront Quote Approval', 'No Hidden Charges', '30-Day Service Warranty'];

const AuthPanel = ({ title, subtitle, className = '' }) => (
  <aside className={`relative hidden overflow-hidden text-white md:flex ${className}`}>
    <img
      src={repairman}
      alt=""
      aria-hidden="true"
      className="absolute inset-0 h-full w-full object-cover object-[55%_center]"
    />
    <div className="absolute inset-0 bg-linear-to-t from-slate-950/95 via-blue-950/75 to-blue-950/35" />
    <Snowflake className="pointer-events-none absolute -right-8 -top-8 h-44 w-44 rotate-12 text-white/5" />
    <WashingMachine className="pointer-events-none absolute -bottom-10 -left-8 h-44 w-44 -rotate-12 text-white/5" />

    <div className="relative flex w-full flex-col justify-between gap-10 p-10">
      <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-bold tracking-wide text-white backdrop-blur-md">
        <Wrench className="h-3.5 w-3.5 shrink-0 text-white" />
        <span>Appliance Utility Service &amp; Engagement</span>
      </div>

      <div>
        <h2 className="text-3xl font-extrabold leading-tight">{title}</h2>
        <p className="mt-3 max-w-sm text-base leading-relaxed text-blue-100">{subtitle}</p>
        <ul className="mt-8 space-y-3 text-sm font-semibold text-blue-50">
          {POINTS.map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  </aside>
);

export default AuthPanel;