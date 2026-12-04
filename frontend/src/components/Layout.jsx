import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Wrench,
  CreditCard,
  Users,
  FileSpreadsheet,
  Mail,
  History,
  Scale,
  PlusCircle,
  UserCircle,
  LogOut,
  Menu,
  X,
  Bell,
  ChevronDown,
  UserCog,
  KeyRound,
  PanelLeftClose,
  PanelLeftOpen,
  UserCheck,
  Eye,
  EyeOff,
  Check,
  ShieldCheck,
  Home,
  AirVent,
  Calendar,
  ClipboardCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import auseLogo from '../assets/ause-logo.png';

const Layout = ({ children }) => {
  const { user, logout, updateUserProfile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('ause_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [newInquiriesCount, setNewInquiriesCount] = useState(0);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const [accountForm, setAccountForm] = useState({
    full_name: '',
    phone_number: '',
    default_address: '',
  });
  const [savingAccount, setSavingAccount] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [showPwd, setShowPwd] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [savingPwd, setSavingPwd] = useState(false);

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('ause_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const role = user?.role || 'customer';
  const isAdmin = role === 'admin';
  const isCustomer = role === 'customer';
  const isTechnician = role === 'technician';

  const adminNavItems = [
    { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Repair Requests', path: '/admin/requests', icon: Wrench },
    { name: 'Payments & Billing', path: '/admin/payments', icon: CreditCard },
    { name: 'Inquiries', path: '/admin/inquiries', icon: Mail },
    { name: 'Technicians', path: '/admin/technicians', icon: UserCheck },
    { name: 'Customers', path: '/admin/customers', icon: Users },
    { name: 'Export Reports', path: '/admin/reports', icon: FileSpreadsheet },
    { name: 'Activity Logs', path: '/admin/activity-logs', icon: History },
    { name: 'System Contract', path: '/admin/developer-contract', icon: Scale },
  ];

  // Customer Top & Mobile Nav
  const customerTopNav = [
    { name: 'My Repairs', path: '/customer/dashboard', icon: Home },
    { name: 'Book a Repair', path: '/customer/new-request', icon: PlusCircle },
    { name: 'My Appliances', path: '/customer/appliances', icon: AirVent },
  ];

  const customerMobileNav = [
    { name: 'Repairs', path: '/customer/dashboard', icon: Home },
    { name: 'Book', path: '/customer/new-request', icon: PlusCircle },
    { name: 'Appliances', path: '/customer/appliances', icon: AirVent },
    { name: 'Profile', path: '/customer/profile', icon: UserCircle },
  ];

  // Technician Top & Mobile Nav
  const technicianTopNav = [
    { name: 'Field Dispatch', path: '/technician/dashboard', icon: Wrench },
    { name: 'Schedule & Route', path: '/technician/schedule', icon: Calendar },
    { name: 'Remittance & History', path: '/technician/history', icon: ClipboardCheck },
  ];

  const technicianMobileNav = [
    { name: 'Dispatch', path: '/technician/dashboard', icon: Wrench },
    { name: 'Route', path: '/technician/schedule', icon: Calendar },
    { name: 'History', path: '/technician/history', icon: ClipboardCheck },
  ];

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/admin/notifications');
      setNotifications(Array.isArray(res.data) ? res.data : res.data?.notifications || []);
    } catch {
      // Ignore if endpoint is temporarily unreachable
    }
    if (isAdmin) {
      try {
        const inqRes = await api.get('/inquiries');
        const list = Array.isArray(inqRes.data) ? inqRes.data : [];
        setNewInquiriesCount(list.filter((i) => i.status === 'New').length);
      } catch {
        // Ignore if inquiries endpoint is unreachable
      }
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 8000);
    const onFocus = () => fetchNotifications();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [isAdmin, location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
        setSidebarOpen(false);
        if (!savingAccount) setAccountModalOpen(false);
        if (!savingPwd) setPasswordModalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [savingAccount, savingPwd]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkAllRead = async () => {
    try {
      await api.put('/admin/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    } catch {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    }
  };

  const handleNotificationClick = async (n) => {
    const id = n.notification_id || n.id;
    if (!n.is_read && id) {
      setNotifications((prev) =>
        prev.map((item) =>
          (item.notification_id || item.id) === id ? { ...item, is_read: 1 } : item
        )
      );
      api.put(`/admin/notifications/${id}/read`).catch(() => {});
    }

    setNotifOpen(false);

    const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
    const ticketQuery = n.request_id ? `?ticket=${n.request_id}` : '';

    if (isAdmin) {
      if (text.includes('payment') || text.includes('receipt')) {
        navigate('/admin/payments');
      } else if (text.includes('inquiry') || text.includes('contact')) {
        navigate('/admin/inquiries');
      } else {
        navigate(`/admin/requests${ticketQuery}`);
      }
    } else if (isTechnician) {
      navigate('/technician/dashboard');
    } else {
      navigate(n.request_id ? `/customer/requests/${n.request_id}` : '/customer/dashboard');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const openManageAccount = () => {
    setProfileOpen(false);
    setAccountForm({
      full_name: user?.full_name || '',
      phone_number: user?.phone_number || '',
      default_address: user?.default_address || '',
    });
    setAccountModalOpen(true);
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!accountForm.full_name.trim()) {
      return toast.error('Full name is required.');
    }
    setSavingAccount(true);
    try {
      const payload = isTechnician
        ? {
            full_name: user?.full_name || accountForm.full_name,
            phone_number: accountForm.phone_number,
            default_address: accountForm.default_address,
          }
        : accountForm;

      const data = await updateUserProfile(payload);
      toast.success(data?.message || 'Account updated.');
      setAccountModalOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update account.');
    } finally {
      setSavingAccount(false);
    }
  };

  const openChangePassword = () => {
    setProfileOpen(false);
    setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
    setShowPwd({ current: false, next: false, confirm: false });
    setPasswordModalOpen(true);
  };

  const pwdChecks = {
    length: pwdForm.new_password.length >= 8,
    upper: /[A-Z]/.test(pwdForm.new_password),
    lower: /[a-z]/.test(pwdForm.new_password),
    number: /\d/.test(pwdForm.new_password),
    special: /[^A-Za-z0-9]/.test(pwdForm.new_password),
    different:
      pwdForm.new_password.length > 0 &&
      pwdForm.new_password !== pwdForm.current_password,
    matches:
      pwdForm.new_password.length > 0 &&
      pwdForm.new_password === pwdForm.confirm_password,
  };

  const allPwdValid = Object.values(pwdChecks).every(Boolean);

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!pwdForm.current_password) {
      return toast.error('Please enter your current password.');
    }
    if (!allPwdValid) {
      return toast.error('Please meet all password security requirements.');
    }
    setSavingPwd(true);
    try {
      const { data } = await api.put('/auth/change-password', {
        current_password: pwdForm.current_password,
        new_password: pwdForm.new_password,
      });
      toast.success(data?.message || 'Password updated successfully.');
      setPasswordModalOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setSavingPwd(false);
    }
  };

  const initials = (user?.full_name || 'User')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const isNavActive = (itemPath) => {
    if (itemPath === '/customer/dashboard') {
      return (
        location.pathname === '/customer/dashboard' ||
        location.pathname.startsWith('/customer/requests/')
      );
    }
    return location.pathname === itemPath;
  };

  const renderRightControls = () => (
    <div className="flex items-center gap-3 sm:gap-4">
      {/* Notification Bell */}
      <div ref={notifRef} className="relative">
        <button
          onClick={() => {
            const nextOpen = !notifOpen;
            setNotifOpen(nextOpen);
            setProfileOpen(false);
            if (nextOpen) fetchNotifications();
          }}
          className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 shadow-2xs transition hover:border-blue-300 hover:text-blue-600"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white">
              {unreadCount}
            </span>
          )}
        </button>

        {notifOpen && (
          <div className="fixed inset-x-4 top-16 z-40 overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2.5 sm:w-80">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <span className="text-sm font-extrabold text-slate-950">Notifications</span>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-400">
                  No notifications yet.
                </p>
              ) : (
                notifications.slice(0, 8).map((n) => (
                  <button
                    type="button"
                    key={n.notification_id || n.id}
                    onClick={() => handleNotificationClick(n)}
                    className={`block w-full px-4 py-3 text-left text-sm transition hover:bg-slate-50 ${
                      !n.is_read ? 'bg-blue-50/50' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      {n.title && <p className="font-extrabold text-slate-950">{n.title}</p>}
                      {!n.is_read && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                      )}
                    </div>
                    <p className="mt-0.5 font-medium text-slate-700">{n.message}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {n.created_at ? new Date(n.created_at).toLocaleString() : 'Just now'}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Gradient User Avatar + Dropdown */}
      <div ref={profileRef} className="relative">
        <button
          onClick={() => {
            setProfileOpen((prev) => !prev);
            setNotifOpen(false);
          }}
          className="flex items-center gap-2.5 rounded-2xl py-1 pr-1 pl-1.5 transition hover:bg-slate-100/80"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-blue-600 to-cyan-500 text-xs font-extrabold text-white shadow-xs shadow-blue-600/20">
            {initials}
          </div>
          <div className="hidden text-left sm:block">
            <p className="text-sm font-extrabold leading-tight text-slate-950">
              {user?.full_name || 'User'}
            </p>
            <p className="text-xs font-medium capitalize text-slate-500">{role}</p>
          </div>
          <div className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500">
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${
                profileOpen ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {profileOpen && (
          <div className="absolute right-0 mt-2.5 w-56 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xl">
            {isCustomer ? (
              <Link
                to="/customer/profile"
                onClick={() => setProfileOpen(false)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <UserCog className="h-4 w-4 text-cyan-500" />
                <span>Manage Profile</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={openManageAccount}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <UserCog className="h-4 w-4 text-cyan-500" />
                <span>Manage Account</span>
              </button>
            )}

            <button
              type="button"
              onClick={openChangePassword}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <KeyRound className="h-4 w-4 text-blue-600" />
              <span>Change Password</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-slate-700 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4 text-rose-500" />
              <span>Log out</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  /* ══════════════════════════════════════════════════════════════
     CUSTOMER & TECHNICIAN: EDGE-TO-EDGE GRADIENT TOP BAR + MOBILE BOTTOM BAR
     ══════════════════════════════════════════════════════════════ */
  if (!isAdmin) {
    const topNavItems = isCustomer ? customerTopNav : technicianTopNav;
    const mobileNavItems = isCustomer ? customerMobileNav : technicianMobileNav;

    return (
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-800">
        <header className="no-print sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-md">
          <div className="flex w-full items-center justify-between px-4 py-3 sm:px-8 lg:px-10">
            <div className="flex items-center gap-8">
              <Link to="/" className="flex items-center gap-2.5" title="AUSE Home">
                <img src={auseLogo} alt="AUSE Logo" className="h-8 w-8 object-contain" />
                <div className="flex items-center gap-2">
                  <span className="text-xl font-black tracking-tight text-slate-950">AUSE</span>
                  <span className="hidden rounded-full border border-blue-100 bg-blue-50/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700 sm:inline-block">
                    {isCustomer ? 'Home Service' : 'Field Tech'}
                  </span>
                </div>
              </Link>

              <nav className="hidden items-center gap-2 md:flex">
                {topNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = isNavActive(item.path);

                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold transition-all ${
                        active
                          ? 'bg-linear-to-br from-blue-600 to-cyan-500 text-white shadow-sm shadow-blue-600/25'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-950'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.name}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {renderRightControls()}
          </div>
        </header>

        <main className="flex-1 px-4 py-7 pb-24 sm:px-8 md:pb-10">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar (Customer & Technician) */}
        <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-md md:hidden">
          <div
            className={`mx-auto grid max-w-md gap-1 ${
              mobileNavItems.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.path);

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold transition ${
                    active ? 'text-blue-600' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <div
                    className={`flex h-7 w-10 items-center justify-center rounded-full transition ${
                      active
                        ? 'bg-linear-to-br from-blue-600 to-cyan-500 text-white shadow-xs shadow-blue-600/25'
                        : ''
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {renderModals()}
      </div>
    );
  }

  /* ══════════════════════════════════════════════════════════════
     ADMIN: SIDEBAR WORKSPACE
     ══════════════════════════════════════════════════════════════ */
  return (
    <div className="flex min-h-screen overflow-x-clip bg-slate-50 text-slate-800">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/30 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200/70 bg-slate-50/95 backdrop-blur-md transition-all duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarCollapsed ? 'w-64 lg:w-20' : 'w-64'
        } ${sidebarOpen ? 'translate-x-0 bg-white' : '-translate-x-full'}`}
      >
        <div
          className={`flex h-17 shrink-0 items-center border-b border-slate-200/60 ${
            sidebarCollapsed
              ? 'justify-between px-5 lg:justify-center lg:px-0'
              : 'justify-between px-5'
          }`}
        >
          <Link to="/" className="flex items-center gap-2.5" title="AUSE Home">
            <img src={auseLogo} alt="AUSE Logo" className="h-8 w-8 shrink-0 object-contain" />
            <span
              className={`text-xl font-black tracking-tight text-slate-950 transition-opacity ${
                sidebarCollapsed ? 'lg:hidden' : ''
              }`}
            >
              AUSE
            </span>
          </Link>

          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav
          className={`flex-1 space-y-1.5 overflow-y-auto py-4 ${
            sidebarCollapsed ? 'px-4 lg:px-2.5' : 'px-4'
          }`}
        >
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;

            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                title={sidebarCollapsed ? item.name : undefined}
                className={`group flex items-center rounded-2xl py-2.5 text-xs font-bold transition-all ${
                  sidebarCollapsed
                    ? 'gap-3 px-3 lg:justify-center lg:gap-0 lg:px-0'
                    : 'gap-3 px-3'
                } ${
                  active
                    ? 'border border-blue-200/80 bg-white text-slate-950 shadow-xs'
                    : 'border border-transparent text-slate-500 hover:bg-white/80 hover:text-slate-900'
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    active
                      ? 'bg-linear-to-br from-blue-600 to-cyan-500 text-white shadow-xs shadow-blue-600/25'
                      : 'bg-white text-blue-600 shadow-2xs group-hover:bg-cyan-50 group-hover:text-cyan-600'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className={`flex-1 truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                  {item.name}
                </span>
                {item.path === '/admin/inquiries' && newInquiriesCount > 0 && (
                  <span
                    className={`rounded-full bg-cyan-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white ${
                      sidebarCollapsed ? 'lg:hidden' : ''
                    }`}
                  >
                    {newInquiriesCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-17 items-center justify-between border-b border-slate-200/60 bg-white/85 px-4 backdrop-blur-md sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 shadow-2xs lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={toggleSidebarCollapse}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Minimize sidebar'}
              className="hidden rounded-xl border border-slate-200/80 bg-white p-2 text-slate-500 shadow-2xs transition hover:border-cyan-300 hover:text-blue-600 lg:inline-flex"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Minimize sidebar'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50 px-3 py-1">
              <span className="h-2 w-2 rounded-full bg-cyan-500" />
              <span className="text-xs font-bold tracking-wide text-slate-600">
                Admin<span className="hidden sm:inline"> Workspace</span>
              </span>
            </div>
          </div>

          {renderRightControls()}
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8">{children}</main>
      </div>

      {renderModals()}
    </div>
  );

  function renderModals() {
    return (
      <>
        {accountModalOpen && (
          <div
            onClick={() => !savingAccount && setAccountModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
                    <UserCog className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-950">Manage Account</h3>
                    <p className="text-[11px] text-slate-400">
                      {isTechnician
                        ? 'Update your field contact number (Name & Specialty are managed by Admin)'
                        : 'Update your display name and contact details'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setAccountModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveAccount} className="mt-4 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Email Address
                  </label>
                  <input
                    type="email"
                    disabled
                    value={user?.email || ''}
                    className="mt-1 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-semibold text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Full Name {isTechnician ? '(Admin-Managed)' : ''}
                  </label>
                  <input
                    type="text"
                    required
                    disabled={isTechnician}
                    value={accountForm.full_name}
                    onChange={(e) =>
                      setAccountForm({ ...accountForm, full_name: e.target.value })
                    }
                    className={`mt-1 w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold ${
                      isTechnician
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500'
                        : 'border-slate-200 bg-slate-50 text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15'
                    }`}
                  />
                </div>

                {isTechnician && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700">
                      Assigned Specialty (Admin-Managed)
                    </label>
                    <input
                      type="text"
                      disabled
                      value={user?.specialty || 'General Appliances'}
                      className="mt-1 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-semibold text-slate-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    placeholder="0917 000 0000"
                    value={accountForm.phone_number}
                    onChange={(e) =>
                      setAccountForm({ ...accountForm, phone_number: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>

                {!isTechnician && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700">
                      Default Address
                    </label>
                    <textarea
                      rows={2}
                      value={accountForm.default_address}
                      onChange={(e) =>
                        setAccountForm({ ...accountForm, default_address: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setAccountModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingAccount}
                    className="rounded-xl bg-linear-to-r from-blue-700 to-blue-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:from-blue-800 hover:to-blue-600 disabled:opacity-60"
                  >
                    {savingAccount ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {passwordModalOpen && (
          <div
            onClick={() => !savingPwd && setPasswordModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-950">Change Password</h3>
                    <p className="text-[11px] text-slate-400">
                      Verify your current password to set a new strong password
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setPasswordModalOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSavePassword} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Current Password *
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showPwd.current ? 'text' : 'password'}
                      required
                      value={pwdForm.current_password}
                      onChange={(e) =>
                        setPwdForm({ ...pwdForm, current_password: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-10 pl-3.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd({ ...showPwd, current: !showPwd.current })}
                      className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600"
                    >
                      {showPwd.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    New Password *
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showPwd.next ? 'text' : 'password'}
                      required
                      value={pwdForm.new_password}
                      onChange={(e) =>
                        setPwdForm({ ...pwdForm, new_password: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-10 pl-3.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd({ ...showPwd, next: !showPwd.next })}
                      className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600"
                    >
                      {showPwd.next ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700">
                    Confirm New Password *
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showPwd.confirm ? 'text' : 'password'}
                      required
                      value={pwdForm.confirm_password}
                      onChange={(e) =>
                        setPwdForm({ ...pwdForm, confirm_password: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-10 pl-3.5 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd({ ...showPwd, confirm: !showPwd.confirm })}
                      className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600"
                    >
                      {showPwd.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <p className="mb-2 text-sm font-semibold text-slate-600">
                    Security Requirements
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {[
                      { ok: pwdChecks.length, label: '8+ characters' },
                      { ok: pwdChecks.upper, label: '1 uppercase (A-Z)' },
                      { ok: pwdChecks.lower, label: '1 lowercase (a-z)' },
                      { ok: pwdChecks.number, label: '1 number (0-9)' },
                      { ok: pwdChecks.special, label: '1 symbol (!@#$)' },
                      { ok: pwdChecks.different, label: 'Not current password' },
                      { ok: pwdChecks.matches, label: 'Passwords match' },
                    ].map((rule) => (
                      <div
                        key={rule.label}
                        className={`flex items-center gap-1.5 font-semibold ${
                          rule.ok ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>{rule.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setPasswordModalOpen(false)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPwd || !allPwdValid}
                    className="rounded-xl bg-linear-to-r from-blue-700 to-blue-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:from-blue-800 hover:to-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingPwd ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </>
    );
  }
};

export default Layout;