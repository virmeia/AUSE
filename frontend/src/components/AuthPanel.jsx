import { CheckCircle2, Snowflake, WashingMachine } from 'lucide-react';
import auseLogo from '../assets/ause-logo.png';
import landingPageBg from '../assets/landingpage-bg.png';

const POINTS = ['Upfront Quote Approval', 'No Hidden Charges', '30-Day Service Warranty'];

const AuthPanel = ({ title, subtitle, className = '' }) => (
  <aside className={`relative hidden overflow-hidden text-white md:flex ${className}`}>
    <img
      src={landingPageBg}
      alt=""
      aria-hidden="true"
      className="absolute inset-0 h-full w-full object-cover object-center"
    />
    <div className="absolute inset-0 bg-linear-to-br from-slate-950/90 via-blue-950/85 to-cyan-800/70" />
    <Snowflake className="pointer-events-none absolute -right-8 -top-8 h-44 w-44 rotate-12 text-white/5" />
    <WashingMachine className="pointer-events-none absolute -bottom-10 -left-8 h-44 w-44 -rotate-12 text-white/5" />

    <div className="relative flex w-full flex-col justify-between gap-10 p-10">
      <div className="flex items-center gap-2.5">
        <img src={auseLogo} alt="" aria-hidden="true" className="h-9 w-auto object-contain brightness-0 invert" />
        <span className="text-xl font-black tracking-tight">AUSE</span>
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
