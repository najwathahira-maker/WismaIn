import React, {
  useState,
  useEffect,
  useMemo,
  useCallback
} from 'react';

import { createRoot } from 'react-dom/client';

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation
} from 'react-router-dom';

import { supabase, isConfigured } from './supabase';

import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  ChevronDown,
  CircleAlert,
  ClipboardList,
  DoorOpen,
  FileImage,
  Filter,
  Home,
  LogOut,
  Mail,
  Menu,
  Plus,
  ShieldCheck,
  Users,
  X,
  Eye,
  Clock3,
  Wrench,
  Search,
  UserRound,
  KeyRound
} from 'lucide-react';

import './style.css';

// =====================================================
// DATA DEMO
// =====================================================

const demoRooms = [
  {
    id: 'r1',
    name: 'Wisma A — Kamar 01',
    capacity: 4,
    facilities: 'AC, kamar mandi dalam, lemari',
    status: 'available'
  },
  {
    id: 'r2',
    name: 'Wisma A — Kamar 02',
    capacity: 3,
    facilities: 'Kipas angin, kamar mandi luar',
    status: 'available'
  },
  {
    id: 'r3',
    name: 'Wisma A — Kamar 03',
    capacity: 4,
    facilities: 'AC, kamar mandi dalam',
    status: 'available'
  },
  {
    id: 'r4',
    name: 'Wisma B — Kamar 01',
    capacity: 2,
    facilities: 'AC, tempat tidur twin',
    status: 'available'
  },
  {
    id: 'r5',
    name: 'Wisma B — Kamar 02',
    capacity: 5,
    facilities: 'AC, kamar mandi dalam, lemari',
    status: 'maintenance'
  },
  {
    id: 'r6',
    name: 'Wisma B — Kamar 03',
    capacity: 3,
    facilities: 'Kipas angin, kamar mandi luar',
    status: 'available'
  }
];

const statusText = {
  pending: 'Menunggu',
  approved: 'Disetujui',
  checkin: 'Check-in',
  completed: 'Selesai',
  rejected: 'Ditolak',
  available: 'Tersedia',
  maintenance: 'Perbaikan',
  full: 'Tidak tersedia'
};

const today = () => {
  const date = new Date();
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return localDate.toISOString().slice(0, 10);
};

// =====================================================
// CONTEXT
// =====================================================

const AppContext = React.createContext(null);

function useApp() {
  return React.useContext(AppContext);
}

// =====================================================
// MAIN APP
// =====================================================

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);

  const [rooms, setRooms] = useState(demoRooms);
  const [reservations, setReservations] = useState([]);
  const [profiles, setProfiles] = useState([]);

  const [loading, setLoading] = useState(true);
  const [demo] = useState(!isConfigured);

  const [notice, setNotice] = useState('');

  async function loadProfile(user) {
    if (!user) {
      setProfile(null);
      return;
    }

    if (!supabase) {
      setProfile({
        id: user.id,
        email: user.email,
        full_name:
          user.user_metadata?.full_name ||
          user.email ||
          'Pengguna',
        role: 'user'
      });

      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error) {
      console.error('Gagal mengambil profil:', error);

      setNotice(
        'Profil belum tersedia. Periksa trigger pembuatan profil di Supabase.'
      );

      setProfile(null);
      return;
    }

    setProfile(data);
  }

  async function refresh() {
    if (!supabase) return;

    try {
      const [
        { data: roomData, error: roomError },
        { data: reservationData, error: reservationError },
        { data: profileData, error: profileError }
      ] = await Promise.all([
        supabase
          .from('rooms')
          .select('*')
          .order('name'),

        supabase
          .from('reservations')
          .select('*, rooms(name)')
          .order('created_at', { ascending: false }),

        supabase
          .from('profiles')
          .select('id, full_name, username, email, role, created_at')
          .order('created_at', { ascending: false })
      ]);

      if (roomError) throw roomError;
      if (reservationError) throw reservationError;
      if (profileError) throw profileError;

      if (roomData) setRooms(roomData);
      if (reservationData) setReservations(reservationData);
      if (profileData) setProfiles(profileData);

    } catch (error) {
      console.error('Gagal memuat data:', error);
      setNotice(error.message || 'Gagal memuat data aplikasi.');
    }
  }

  useEffect(() => {
    let alive = true;
    let subscription;

    async function initialize() {
      try {
        if (supabase) {
          const {
            data: { session: currentSession }
          } = await supabase.auth.getSession();

          if (!alive) return;

          setSession(currentSession);

          await loadProfile(currentSession?.user);
          await refresh();

          const authListener = supabase.auth.onAuthStateChange(
            (_event, newSession) => {
              setSession(newSession);

              window.setTimeout(async () => {
                if (!alive) return;

                await loadProfile(newSession?.user);

                if (newSession) {
                  await refresh();
                } else {
                  setReservations([]);
                  setProfiles([]);
                }
              }, 0);
            }
          );

          subscription = authListener.data.subscription;
        }
      } catch (error) {
        console.error('Inisialisasi gagal:', error);
      } finally {
        if (alive) setLoading(false);
      }
    }

    initialize();

    return () => {
      alive = false;
      subscription?.unsubscribe();
    };
  }, []);

  async function signOut() {
    if (supabase) {
      const { error } = await supabase.auth.signOut();

      if (error) {
        setNotice(error.message);
        return;
      }
    }

    setSession(null);
    setProfile(null);
  }

  const value = {
    session,
    profile,
    setProfile,
    rooms,
    setRooms,
    reservations,
    setReservations,
    profiles,
    refresh,
    notice,
    setNotice,
    demo,
    signOut
  };

  if (loading) {
    return (
      <div className="center-screen">
        <div className="spinner" />
        Memuat WismaIn...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <AppContext.Provider value={value}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />

          <Route
            path="/app"
            element={
              <Guard role="user">
                <UserArea />
              </Guard>
            }
          />

          <Route
            path="/admin"
            element={
              <Guard role="admin">
                <AdminArea />
              </Guard>
            }
          />

          <Route path="/403" element={<Forbidden />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        {notice && (
          <div
            className="toast"
            onClick={() => setNotice('')}
            role="button"
          >
            <CircleAlert size={17} />
            <span>{notice}</span>
            <X size={16} />
          </div>
        )}
      </AppContext.Provider>
    </BrowserRouter>
  );
}

// =====================================================
// LANDING PAGE
// =====================================================

function Landing() {
  const { rooms } = useApp();
  const navigate = useNavigate();

  const available = rooms.filter(
    room => room.status === 'available'
  ).length;

  const capacity = rooms
    .filter(room => room.status === 'available')
    .reduce(
      (total, room) => total + Number(room.capacity || 0),
      0
    );

  return (
    <main className="landing">
      <nav className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark">W</span>
          Wisma<span>In</span>
        </a>

        <button
          className="btn btn-outline"
          onClick={() => navigate('/login')}
        >
          Masuk
          <ArrowRight size={16} />
        </button>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="pulse" />
            LAYANAN RESERVASI WISMA
          </div>

          <h1>
            Tempat singgah yang nyaman,
            <em> untuk keluarga.</em>
          </h1>

          <p className="lead">
            WismaIn memudahkan wali santri mengajukan reservasi
            penginapan di lingkungan kampus Universitas
            Darussalam Gontor dengan proses yang tertata
            dan transparan.
          </p>

          <div className="hero-actions">
            <button
              className="btn btn-primary btn-large"
              onClick={() => navigate('/login')}
            >
              Masuk untuk Reservasi
              <ArrowRight size={18} />
            </button>

            <span className="secure-note">
              <ShieldCheck size={15} />
              Reservasi aman dan terkelola
            </span>
          </div>

          <div className="availability">
            <div className="availability-head">
              <div>
                <small>KETERSEDIAAN WISMA</small>
                <strong>Informasi kamar hari ini</strong>
              </div>

              <span className="live-dot">● Terkini</span>
            </div>

            <div className="availability-stats">
              <div>
                <BedDouble />
                <b>{available}</b>
                <span>Kamar tersedia</span>
              </div>

              <div>
                <Users />
                <b>{capacity}</b>
                <span>Kapasitas tamu</span>
              </div>

              <div>
                <DoorOpen />
                <b>{rooms.length}</b>
                <span>Total kamar</span>
              </div>
            </div>

            <p className="muted tiny">
              *Informasi ringkas. Ketersediaan final mengikuti
              tanggal reservasi.
            </p>
          </div>
        </div>

        <div className="hero-visual">
          <img
            src="/kampus-unida.webp"
            alt="Gerbang gedung Universitas Darussalam Gontor"
          />

          <div className="image-shade" />

          <div className="photo-caption">
            <span className="caption-icon">
              <Home size={18} />
            </span>

            <div>
              <b>Universitas Darussalam Gontor</b>
              <small>Pusat layanan Wisma Wali Santri</small>
            </div>
          </div>

          <div className="floating-status">
            <span className="status-icon">
              <Check size={18} />
            </span>

            <div>
              <small>STATUS KAMAR</small>
              <b>{available} kamar tersedia</b>
              <span>Siap menerima pengajuan</span>
            </div>
          </div>

          <div className="decor-circle" />
        </div>
      </section>

      <footer className="landing-footer">
        <span>© {new Date().getFullYear()} WismaIn</span>
        <span>Sistem Informasi Reservasi Wisma Wali Santri</span>
        <span>UNIDA Gontor</span>
      </footer>
    </main>
  );
}

// =====================================================
// LOGIN DAN REGISTRASI
// =====================================================

function Login() {
  const { session, profile, setNotice } = useApp();
  const nav = useNavigate();

  const [mode, setMode] = useState('login');

  const [identity, setIdentity] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (session && profile) {
      nav(
        profile.role === 'admin' ? '/admin' : '/app',
        { replace: true }
      );
    }
  }, [session, profile, nav]);

  async function login(e) {
  e.preventDefault();

  try {
    if (!supabase) {
      throw new Error('Supabase belum terhubung.');
    }

    setBusy(true);
    setNotice('');

    let loginEmail = identity.trim();

    if (!loginEmail.includes('@')) {
      const { data, error } = await supabase.rpc(
        'email_for_username',
        {
          input_username: loginEmail.toLowerCase()
        }
      );

      if (error || !data) {
        throw new Error('Username tidak ditemukan.');
      }

      loginEmail = data;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim().toLowerCase(),
      password
    });

    if (error) throw error;

    console.log('LOGIN BERHASIL:', data.user);

  } catch (error) {
    console.error('LOGIN GAGAL:', error);
    setNotice(error.message || 'Login gagal.');
  } finally {
    setBusy(false);
  }
}

  async function register(e) {
    e.preventDefault();

    if (!supabase) {
      setNotice('Supabase belum terhubung.');
      return;
    }

    const cleanUsername = username.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setNotice(
        'Username harus 3–24 karakter dan hanya menggunakan huruf kecil, angka, atau garis bawah.'
      );
      return;
    }

    if (password.length < 8) {
      setNotice('Password minimal 8 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setNotice('Konfirmasi password tidak sama.');
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            user_name: cleanUsername
          },
          emailRedirectTo: window.location.origin + '/login'
        }
      });

      if (error) throw error;

      setNotice(
        data.session
          ? 'Pendaftaran berhasil. Akun pengguna sudah dibuat.'
          : 'Pendaftaran berhasil. Silakan periksa email untuk konfirmasi.'
      );

      setMode('login');
      setIdentity(email.trim());

      setFullName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');

    } catch (error) {
      setNotice(error.message || 'Pendaftaran gagal.');
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    if (!supabase) {
      setNotice('Supabase belum terhubung.');
      return;
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + '/login'
      }
    });

    if (error) {
      setNotice(error.message);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-art">
        <img
          src="/kampus-unida.webp"
          alt="Kampus UNIDA Gontor"
        />

        <div className="auth-art-overlay">
          <a className="brand brand-light" href="/">
            <span className="brand-mark">W</span>
            Wisma<span>In</span>
          </a>

          <div>
            <p className="eyebrow">SELAMAT DATANG</p>
            <h2>Satu pintu untuk layanan wisma.</h2>
            <p>
              Masuk untuk mengajukan dan memantau reservasi Anda.
            </p>
          </div>

          <small>Universitas Darussalam Gontor</small>
        </div>
      </div>

      <div className="auth-panel">
        <button
          className="back-link"
          onClick={() => nav('/')}
        >
          ← Kembali ke beranda
        </button>

        <div className="auth-card">
          <div className="auth-symbol">
            <KeyRound />
          </div>

          <p className="eyebrow">PORTAL WISMAIN</p>

          <h1>
            {mode === 'login' ? 'Masuk akun' : 'Daftar akun'}
          </h1>

          <p className="muted">
            {mode === 'login'
              ? 'Gunakan akun terdaftar untuk melanjutkan.'
              : 'Buat akun untuk menggunakan layanan reservasi wisma.'}
          </p>

          {mode === 'login' && (
            <>
              <button
                className="google-btn"
                onClick={google}
                type="button"
              >
                <GoogleIcon />
                Masuk dengan Google
              </button>

              <div className="or">
                <span />
                atau masuk dengan email
                <span />
              </div>
            </>
          )}

          <form
            onSubmit={mode === 'login' ? login : register}
          >
            {mode === 'register' && (
              <>
                <label>Nama lengkap</label>

                <div className="input-wrap">
                  <UserRound />

                  <input
                    type="text"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="Masukkan nama lengkap"
                    required
                  />
                </div>

                <label>Username</label>

                <div className="input-wrap">
                  <UserRound />

                  <input
                    type="text"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="Contoh: wali_santri"
                    required
                  />
                </div>
              </>
            )}

            <label>
              {mode === 'login' ? 'Email atau Username' : 'Email'}
            </label>

            <div className="input-wrap">
              <Mail />

              <input
                type={mode === 'login' ? 'text' : 'email'}
                value={mode === 'login' ? identity : email}
                onChange={e => {
                  if (mode === 'login') {
                    setIdentity(e.target.value);
                  } else {
                    setEmail(e.target.value);
                  }
                }}
                placeholder={
                  mode === 'login'
                    ? 'Email atau username'
                    : 'nama@email.com'
                }
                required
              />
            </div>

            <label>Password</label>

            <div className="input-wrap">
              <KeyRound />

              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Masukkan password"
                required
              />

              <button
                type="button"
                className="icon-btn"
                onClick={() => setShow(!show)}
              >
                <Eye size={17} />
              </button>
            </div>

            {mode === 'register' && (
              <>
                <label>Konfirmasi password</label>

                <div className="input-wrap">
                  <KeyRound />

                  <input
                    type={show ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi password"
                    required
                  />
                </div>

                <p className="tiny muted">
                  Akun baru otomatis memiliki akses sebagai pengguna.
                </p>
              </>
            )}

            <button
              className="btn btn-primary full"
              disabled={busy}
            >
              {busy
                ? 'Memproses...'
                : mode === 'login'
                  ? 'Masuk'
                  : 'Daftar akun'}

              <ArrowRight size={17} />
            </button>
          </form>

          <p className="auth-foot">
            {mode === 'login'
              ? 'Belum punya akun? '
              : 'Sudah punya akun? '}

            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setMode(
                  mode === 'login' ? 'register' : 'login'
                );

                setPassword('');
                setConfirmPassword('');
              }}
            >
              {mode === 'login'
                ? 'Daftar sekarang'
                : 'Masuk'}
            </button>
          </p>

          {mode === 'login' && (
            <p className="auth-foot">
              Akses admin dan pengguna menggunakan halaman
              masuk yang sama.
            </p>
          )}

          {!isConfigured && (
            <div className="demo-alert">
              Mode pratinjau aktif. Konfigurasikan Supabase
              untuk autentikasi dan penyimpanan data nyata.
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

function GoogleIcon() {
  return <span className="google-g">G</span>;
}

// =====================================================
// AUTHORIZATION
// =====================================================

function Guard({ role, children }) {
  const { session, profile } = useApp();

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) {
    return (
      <div className="center-screen">
        <div className="spinner" />
        Memuat profil...
      </div>
    );
  }

  if (role === 'admin' && profile.role !== 'admin') {
    return <Navigate to="/403" replace />;
  }

  if (role === 'user' && profile.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  return children;
}

function Forbidden() {
  return (
    <div className="center-screen">
      <div className="forbidden">403</div>
      <h2>Akses Ditolak</h2>
      <p>
        Akun Anda tidak memiliki izin untuk membuka halaman admin.
      </p>

      <a className="btn btn-primary" href="/app">
        Kembali ke halaman pengguna
      </a>
    </div>
  );
}

// =====================================================
// LAYOUT DASHBOARD
// =====================================================

function Shell({
  children,
  admin = false,
  active = 'reservasi'
}) {
  const { profile, signOut } = useApp();
  const [menu, setMenu] = useState(false);

  const menuItems = admin
    ? [
        ['dashboard', 'Dashboard', Home],
        ['reservasi', 'Reservasi Masuk', ClipboardList],
        ['pengguna', 'Data Pengguna', Users],
        ['kamar', 'Kelola Kamar', BedDouble]
      ]
    : [
        ['dashboard', 'Dashboard', Home],
        ['reservasi', 'Reservasi', CalendarDays],
        ['riwayat', 'Riwayat Saya', ClipboardList],
        ['profil', 'Profil Saya', UserRound]
      ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menu ? 'open' : ''}`}>
        <a className="brand" href="/">
          <span className="brand-mark">W</span>
          Wisma<span>In</span>
        </a>

        <div className="side-label">MENU UTAMA</div>

        {menuItems.map(([id, label, Icon]) => (
          <a
            key={id}
            className={`side-link ${active === id ? 'active' : ''}`}
            href={admin ? `/admin?tab=${id}` : `/app?tab=${id}`}
            onClick={() => setMenu(false)}
          >
            <Icon size={18} />
            {label}
          </a>
        ))}

        <div className="side-bottom">
          <div className="profile-mini">
            <div className="avatar">
              {(profile?.full_name || profile?.email || 'U')[0].toUpperCase()}
            </div>

            <div>
              <b>
                {profile?.full_name || profile?.email || 'Pengguna'}
              </b>

              <small>
                {admin ? 'Administrator' : 'Wali Santri / Pengguna'}
              </small>
            </div>
          </div>

          <button
            className="side-link logout"
            onClick={signOut}
          >
            <LogOut size={18} />
            Keluar
          </button>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="app-header">
          <button
            className="icon-btn mobile-menu"
            onClick={() => setMenu(!menu)}
          >
            <Menu />
          </button>

          <div>
            <small>UNIVERSITAS DARUSSALAM GONTOR</small>
            <b>
              {admin
                ? 'Panel Pengelola Wisma'
                : 'Portal Reservasi Wisma'}
            </b>
          </div>

          <div className="header-right">
            <span className="header-secure">
              <ShieldCheck size={15} />
              Sistem terproteksi
            </span>

            <div className="avatar">
              {(profile?.full_name || 'U')[0].toUpperCase()}
            </div>
          </div>
        </header>

        <main className="page-content">
          {children}
        </main>
      </div>

      {menu && (
        <div
          className="scrim"
          onClick={() => setMenu(false)}
        />
      )}
    </div>
  );
}

// =====================================================
// USER AREA
// =====================================================

function UserArea() {
  const {
    profile,
    rooms,
    reservations,
    refresh,
    demo,
    setNotice
  } = useApp();

  const pageLocation = useLocation();
  const params = new URLSearchParams(pageLocation.search);
  const tab = params.get('tab') || 'dashboard';
  const reservation = pageLocation.state?.reservation;

  const myReservations = reservations.filter(
    item => item.user_id === profile?.id
  );

  return (
    <Shell
      active={tab === 'konfirmasi' ? 'reservasi' : tab}
    >
      {tab === 'konfirmasi' ? (
        <ConfirmationPage reservation={reservation} />
      ) : tab === 'dashboard' ? (
        <UserDashboard
          profile={profile}
          rooms={rooms}
          reservations={myReservations}
        />
      ) : tab === 'profil' ? (
        <UserProfile profile={profile} />
      ) : tab === 'riwayat' ? (
        <>
          <div className="page-heading">
            <div>
              <p className="eyebrow">PORTAL PENGGUNA</p>
              <h1>Riwayat Reservasi</h1>
              <p className="muted">
                Pantau status pengajuan dan tiket digital Anda.
              </p>
            </div>

            <span className="date-chip">
              <CalendarDays size={16} />
              {new Date().toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric'
              })}
            </span>
          </div>

          <History reservations={myReservations} />
        </>
      ) : (
        <>
          <div className="page-heading">
            <div>
              <p className="eyebrow">PORTAL PENGGUNA</p>
              <h1>Ajukan Reservasi</h1>
              <p className="muted">
                Silakan periksa ketersediaan kamar sebelum mengirim pengajuan.
              </p>
            </div>

            <span className="date-chip">
              <CalendarDays size={16} />
              {new Date().toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric'
              })}
            </span>
          </div>

          <BookingForm
            profile={profile}
            rooms={rooms}
            refresh={refresh}
            demo={demo}
            setNotice={setNotice}
          />
        </>
      )}
    </Shell>
  );
}

// =====================================================
// DASHBOARD PENGGUNA
// =====================================================

function UserDashboard({ profile, rooms, reservations }) {
  const navigate = useNavigate();

  const pending = reservations.filter(
    item => item.status === 'pending'
  ).length;

  const approved = reservations.filter(
    item => item.status === 'approved'
  ).length;

  const available = rooms.filter(
    room => room.status === 'available'
  ).length;

  const recent = [...reservations]
    .sort(
      (a, b) =>
        new Date(b.created_at || 0) -
        new Date(a.created_at || 0)
    )
    .slice(0, 5);

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">PORTAL PENGGUNA</p>
          <h1>Dashboard</h1>
          <p className="muted">
            Selamat datang, {profile?.full_name || 'Pengguna'}.
            Pantau aktivitas reservasi wisma Anda di sini.
          </p>
        </div>

        <span className="date-chip">
          <CalendarDays size={16} />
          {new Date().toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })}
        </span>
      </div>

      <div className="stats-grid">
        <Stat
          icon={ClipboardList}
          label="Total reservasi"
          value={reservations.length}
          hint="Seluruh pengajuan Anda"
        />

        <Stat
          icon={Clock3}
          label="Menunggu"
          value={pending}
          hint="Menunggu verifikasi admin"
        />

        <Stat
          icon={Check}
          label="Disetujui"
          value={approved}
          hint="Reservasi telah disetujui"
        />

        <Stat
          icon={BedDouble}
          label="Kamar tersedia"
          value={available}
          hint="Status operasional kamar"
        />
      </div>

      <section className="panel">
        <div className="panel-title">
          <div>
            <h2>Mulai Reservasi</h2>
            <p className="muted">
              Ajukan kunjungan dan periksa kamar yang tersedia.
            </p>
          </div>

          <span className="step-badge">
            <CalendarDays size={18} />
          </span>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate('/app?tab=reservasi')}
        >
          Ajukan Reservasi
          <ArrowRight size={17} />
        </button>
      </section>

      <section className="panel">
        <div className="panel-title">
          <div>
            <h2>Aktivitas Reservasi Terbaru</h2>
            <p className="muted">
              Lima pengajuan reservasi terakhir Anda.
            </p>
          </div>

          <button
            type="button"
            className="text-btn"
            onClick={() => navigate('/app?tab=riwayat')}
          >
            Lihat semua
          </button>
        </div>

        {recent.length === 0 ? (
          <Empty text="Belum ada aktivitas reservasi." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nama Mahasiswi</th>
                  <th>Kamar</th>
                  <th>Tanggal Kunjungan</th>
                  <th>Jumlah Tamu</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {recent.map(item => (
                  <tr key={item.id}>
                    <td>
                      <b>{item.student_name}</b>
                    </td>
                    <td>{item.rooms?.name || item.room_name || '—'}</td>
                    <td>
                      {item.check_in} – {item.check_out}
                    </td>
                    <td>{item.guest_count} orang</td>
                    <td>
                      <Status status={item.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

// =====================================================
// user profile
// =====================================================


function UserProfile({ profile }) {
  const { setProfile, setNotice, demo } = useApp();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [username, setUsername] = useState(profile?.username || '');

  useEffect(() => {
    setFullName(profile?.full_name || '');
    setUsername(profile?.username || '');
  }, [profile?.id, profile?.full_name, profile?.username]);

  function cancelEdit() {
    setFullName(profile?.full_name || '');
    setUsername(profile?.username || '');
    setEditing(false);
  }

  async function saveProfile(event) {
    event.preventDefault();

    const cleanName = fullName.trim();
    const cleanUsername = username.trim().toLowerCase();

    if (!cleanName) {
      setNotice('Nama lengkap wajib diisi.');
      return;
    }

    if (cleanUsername && !/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setNotice('Username harus 3–24 karakter dan hanya menggunakan huruf kecil, angka, atau garis bawah.');
      return;
    }

    setSaving(true);

    try {
      if (demo || !supabase) {
        const updatedProfile = {
          ...profile,
          full_name: cleanName,
          username: cleanUsername
        };
        setProfile(updatedProfile);
        setNotice('Perubahan profil tersimpan pada mode pratinjau.');
      } else {
        const { data, error } = await supabase
          .from('profiles')
          .update({
            full_name: cleanName,
            username: cleanUsername || null
          })
          .eq('id', profile.id)
          .select('*')
          .single();

        if (error) throw error;

        setProfile(data);
        setNotice('Profil berhasil disimpan.');
      }

      setEditing(false);
    } catch (error) {
      console.error('Gagal menyimpan profil:', error);
      setNotice(error.message || 'Gagal menyimpan perubahan profil.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">AKUN PENGGUNA</p>
          <h1>Profil Saya</h1>
          <p className="muted">
            Lihat dan perbarui informasi akun yang terdaftar pada sistem WismaIn.
          </p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-title">
          <div>
            <h2>Informasi Pengguna</h2>
            <p className="muted">
              {editing ? 'Perbarui nama dan username akun Anda.' : 'Detail informasi akun Anda.'}
            </p>
          </div>

          <span className="step-badge">
            <UserRound size={18} />
          </span>
        </div>

        <div className="profile-mini">
          <div className="avatar">
            {(fullName || profile?.email || 'U')[0].toUpperCase()}
          </div>

          <div>
            <b>{fullName || 'Nama belum diisi'}</b>
            <small>Wali Santri / Pengguna</small>
          </div>
        </div>

        <form onSubmit={saveProfile}>
          <div className="form-grid" style={{ marginTop: 24 }}>
            <div>
              <label htmlFor="profile-full-name">Nama Lengkap</label>
              <input
                id="profile-full-name"
                value={fullName}
                onChange={event => setFullName(event.target.value)}
                readOnly={!editing}
                required
              />
            </div>

            <div>
              <label htmlFor="profile-username">Username</label>
              <input
                id="profile-username"
                value={username}
                onChange={event => setUsername(event.target.value)}
                readOnly={!editing}
                placeholder="Masukkan username"
              />
            </div>

            <div>
              <label>Email</label>
              <input value={profile?.email || ''} readOnly />
            </div>

            <div>
              <label>Peran Akun</label>
              <input
                value={profile?.role === 'admin' ? 'Administrator' : 'Pengguna'}
                readOnly
              />
            </div>

            <div>
              <label>ID Pengguna</label>
              <input value={profile?.id || ''} readOnly />
            </div>

            <div>
              <label>Status Akun</label>
              <input value="Aktif" readOnly />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 24, flexWrap: 'wrap' }}>
            {editing ? (
              <>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={cancelEdit}
                  disabled={saving}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                  {!saving && <Check size={17} />}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setEditing(true)}
              >
                <UserRound size={17} />
                Edit Profil
              </button>
            )}
          </div>
        </form>
      </section>
    </>
  );
}


// =====================================================
// HALAMAN KONFIRMASI RESERVASI
// =====================================================

function ConfirmationPage({ reservation }) {
  const navigate = useNavigate();

  if (!reservation) {
    return (
      <section className="panel confirmation-panel">
        <div className="confirmation-icon">
          <CircleAlert size={38} />
        </div>

        <h2>Data konfirmasi tidak ditemukan</h2>

        <p className="muted">
          Silakan periksa pengajuan melalui halaman Riwayat Saya.
        </p>

        <button
          className="btn btn-primary"
          onClick={() => navigate('/app?tab=riwayat')}
        >
          Lihat Riwayat Reservasi
        </button>
      </section>
    );
  }

  return (
    <section className="panel confirmation-panel">
      <div className="confirmation-icon">
        <Check size={42} />
      </div>

      <h1>Pengajuan Berhasil Dikirim!</h1>

      <p className="muted">
        Terima kasih. Pengajuan reservasi Anda telah berhasil
        dikirim dan sedang menunggu konfirmasi dari pengelola wisma.
      </p>

      <div className="confirmation-status">
        <Clock3 size={19} />
        <div>
          <b>Menunggu Konfirmasi Admin</b>
          <small>Status pengajuan reservasi</small>
        </div>
      </div>

      <div className="confirmation-details">
        <h3>Detail Reservasi</h3>

        <div className="confirmation-row">
          <span>Nama Mahasiswi</span>
          <b>{reservation.student_name}</b>
        </div>

        <div className="confirmation-row">
          <span>Nama Wali</span>
          <b>{reservation.guardian_name}</b>
        </div>

        <div className="confirmation-row">
          <span>Hubungan</span>
          <b>{reservation.relationship}</b>
        </div>

        <div className="confirmation-row">
          <span>Kamar</span>
          <b>{reservation.room_name}</b>
        </div>

        <div className="confirmation-row">
          <span>Check-in</span>
          <b>{reservation.check_in}</b>
        </div>

        <div className="confirmation-row">
          <span>Check-out</span>
          <b>{reservation.check_out}</b>
        </div>

        <div className="confirmation-row">
          <span>Jumlah Tamu</span>
          <b>{reservation.guest_count} orang</b>
        </div>
      </div>

      <p className="confirmation-note">
        Silakan pantau status pengajuan Anda melalui menu Riwayat Saya.
      </p>

      <div className="confirmation-actions">
        <button
          className="btn btn-primary"
          onClick={() => navigate('/app?tab=riwayat')}
        >
          <ClipboardList size={17} />
          Lihat Riwayat Reservasi
        </button>

        <button
          className="btn btn-soft"
          onClick={() => navigate('/app?tab=reservasi')}
        >
          Kembali ke Reservasi
        </button>
      </div>
    </section>
  );
}

// =====================================================
// BOOKING FORM
// =====================================================

function BookingForm({
  profile,
  rooms,
  refresh,
  demo,
  setNotice
}) {
  const navigate = useNavigate();
  const [checkin, setCheckin] = useState(today());
  const [checkout, setCheckout] = useState('');

  const [guests, setGuests] = useState(1);
  const [roomId, setRoomId] = useState('');

  const [student, setStudent] = useState('');
  const [guardian, setGuardian] = useState(
    profile?.full_name || ''
  );

  const [relation, setRelation] = useState('Ayah');
  const [notes, setNotes] = useState('');

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');

  const [busy, setBusy] = useState(false);
  const [availability, setAvailability] = useState([]);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setChecked(false);
    setRoomId('');

    if (checkout && checkout > checkin) {
      checkAvailability();
    }
  }, [checkin, checkout, guests, rooms]);

  async function checkAvailability() {
    if (!checkout || checkout <= checkin) {
      setNotice('Tanggal check-out harus setelah check-in.');
      return;
    }

    let busyIds = [];

    if (supabase) {
      const { data, error } = await supabase
        .from('reservations')
        .select('room_id')
        .in('status', ['pending', 'approved', 'checkin'])
        .lt('check_in', checkout)
        .gt('check_out', checkin);

      if (error) {
        setNotice(error.message);
        return;
      }

      busyIds = (data || []).map(item => item.room_id);
    }

    const result = rooms.map(room => ({
      ...room,
      canBook:
        room.status === 'available' &&
        Number(room.capacity) >= Number(guests) &&
        !busyIds.includes(room.id)
    }));

    setAvailability(result);
    setChecked(true);
  }


async function submit(e) {
  e.preventDefault();

  if (!checked || !checkout || checkout <= checkin) {
    setNotice(
      'Pilih tanggal check-out yang valid dan periksa ketersediaan.'
    );
    return;
  }

  if (!roomId || !student.trim() || !guardian.trim()) {
    setNotice('Lengkapi data reservasi terlebih dahulu.');
    return;
  }

  setBusy(true);

  try {
    if (!supabase) {
      setNotice(
        'Mode pratinjau: data belum dikirim. Hubungkan Supabase untuk menyimpan reservasi.'
      );
      return;
    }

    let path = null;

    if (file) {
      const extension = file.name.split('.').pop();

      path = `${profile.id}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('ktp-uploads')
        .upload(path, file, {
          upsert: false,
          contentType: file.type
        });

      if (uploadError) throw uploadError;
    }

    const selectedRoom = rooms.find(
      room => room.id === roomId
    );

    const reservationData = {
      student_name: student.trim(),
      guardian_name: guardian.trim(),
      relationship: relation,
      room_name: selectedRoom?.name || '—',
      check_in: checkin,
      check_out: checkout,
      guest_count: Number(guests)
    };

    const { error } = await supabase
      .from('reservations')
      .insert({
        user_id: profile.id,
        student_name: student.trim(),
        guardian_name: guardian.trim(),
        relationship: relation,
        room_id: roomId,
        check_in: checkin,
        check_out: checkout,
        guest_count: Number(guests),
        notes,
        identity_path: path,
        status: 'pending'
      });

    if (error) throw error;

navigate('/app?tab=konfirmasi', {
  state: {
    reservation: reservationData
  }
});

await refresh();

  } catch (error) {
    setNotice(error.message || 'Gagal mengirim reservasi.');
  } finally {
    setBusy(false);
  }
}


  function handleFile(e) {
    const selectedFile = e.target.files?.[0];

    if (!selectedFile) return;

    if (selectedFile.size > 5 * 1024 * 1024) {
      setNotice('Ukuran file maksimal 5 MB.');
      e.target.value = '';
      return;
    }

    if (!['image/jpeg', 'image/png'].includes(selectedFile.type)) {
      setNotice('File harus berupa JPG atau PNG.');
      e.target.value = '';
      return;
    }

    if (preview) {
      URL.revokeObjectURL(preview);
    }

    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));
  }

  function removeFile() {
    if (preview) {
      URL.revokeObjectURL(preview);
    }

    setFile(null);
    setPreview('');
  }

  return (
    <div className="booking-grid">
      <section className="panel">
        <div className="panel-title">
          <div>
            <h2>Periksa ketersediaan</h2>
            <p className="muted">
              Tentukan jadwal kunjungan dan jumlah tamu.
            </p>
          </div>

          <span className="step-badge">01</span>
        </div>

        <div className="form-grid">
          <div>
            <label>Check-in</label>

            <input
              type="date"
              min={today()}
              value={checkin}
              onChange={e => setCheckin(e.target.value)}
              required
            />
          </div>

          <div>
            <label>Check-out</label>

            <input
              type="date"
              min={checkin}
              value={checkout}
              onChange={e => setCheckout(e.target.value)}
              required
            />
          </div>

          <div>
            <label>Jumlah tamu</label>

            <select
              value={guests}
              onChange={e => setGuests(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map(number => (
                <option key={number} value={number}>
                  {number}
                </option>
              ))}
            </select>
          </div>

          <div className="check-action">
            <button
              type="button"
              className="btn btn-soft full"
              onClick={checkAvailability}
              disabled={!checkout || checkout <= checkin}
            >
              <Search size={16} />
              Cek kamar tersedia
            </button>
          </div>
        </div>

        {checked && (
          <div className="availability-result">
            <div className="result-head">
              <b>
                {availability.filter(room => room.canBook).length}
                {' '}kamar cocok
              </b>

              <span className="muted tiny">
                {checkin} — {checkout}
              </span>
            </div>

            {availability.length === 0 ? (
              <p className="muted">Belum ada data kamar.</p>
            ) : (
              availability.map(room => (
                <label
                  key={room.id}
                  className={`room-option ${
                    roomId === room.id ? 'selected' : ''
                  } ${
                    !room.canBook ? 'room-disabled' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="room"
                    checked={roomId === room.id}
                    disabled={!room.canBook}
                    onChange={() => setRoomId(room.id)}
                  />

                  <div>
                    <b>{room.name}</b>

                    <small>
                      Kapasitas {room.capacity} tamu ·{' '}
                      {room.facilities}
                    </small>
                  </div>

                  <span
                    className={
                      room.canBook
                        ? 'available-tag'
                        : 'unavailable-tag'
                    }
                  >
                    {room.canBook
                      ? 'Tersedia'
                      : room.status === 'maintenance'
                        ? 'Perbaikan'
                        : 'Penuh / Tidak tersedia'}
                  </span>
                </label>
              ))
            )}
          </div>
        )}

        <div className="room-legend">
          <span>
            <i className="legend-dot green" />
            Tersedia
          </span>

          <span>
            <i className="legend-dot red" />
            Penuh / Tidak tersedia
          </span>

          <span>
            <i className="legend-dot amber" />
            Perbaikan
          </span>
        </div>
      </section>

      <section className="panel">
        <div className="panel-title">
          <div>
            <h2>Data reservasi</h2>
            <p className="muted">
              Isi data wali dan mahasiswi yang dikunjungi.
            </p>
          </div>

          <span className="step-badge">02</span>
        </div>

        <form className="stack-form" onSubmit={submit}>
          <div>
            <label>Nama Mahasiswi</label>

            <input
              value={student}
              onChange={e => setStudent(e.target.value)}
              placeholder="Nama lengkap mahasiswi"
              required
            />
          </div>

          <div>
            <label>Nama Wali</label>

            <input
              value={guardian}
              onChange={e => setGuardian(e.target.value)}
              placeholder="Nama lengkap wali"
              required
            />
          </div>

          <div className="form-grid">
            <div>
              <label>Hubungan</label>

              <select
                value={relation}
                onChange={e => setRelation(e.target.value)}
              >
                <option>Ayah</option>
                <option>Ibu</option>
                <option>Wali</option>
              </select>
            </div>

            <div>
              <label>Jumlah Tamu</label>

              <input
                type="number"
                min="1"
                max="8"
                value={guests}
                onChange={e => {
                  setGuests(Number(e.target.value));
                  setChecked(false);
                  setRoomId('');
                }}
              />
            </div>
          </div>

          <div>
            <label>
              Catatan tambahan <span className="muted">(opsional)</span>
            </label>

            <textarea
              rows="3"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Informasi tambahan untuk pengelola..."
            />
          </div>

          <div>
            <label>
              Foto KTP / Identitas{' '}
              <span className="muted">(opsional)</span>
            </label>

            <label className="upload-box">
              <FileImage size={22} />

              <span>
                {file
                  ? file.name
                  : 'Klik untuk mengunggah foto identitas'}
              </span>

              <small>JPG, PNG maksimal 5 MB</small>

              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={handleFile}
              />
            </label>

            {preview && (
              <div className="preview-wrap">
                <img src={preview} alt="Pratinjau identitas" />

                <button
                  type="button"
                  className="icon-btn"
                  onClick={removeFile}
                >
                  <X />
                </button>
              </div>
            )}
          </div>

          <button
            className="btn btn-primary full"
            disabled={busy || !checked || !roomId}
          >
            {busy
              ? 'Mengirim...'
              : 'Kirim Pengajuan Reservasi'}

            <ArrowRight size={17} />
          </button>

          <p className="tiny muted">
            Pengajuan akan berstatus Menunggu sampai diverifikasi
            pengelola wisma.
          </p>
        </form>
      </section>
    </div>
  );
}



// =====================================================
// RIWAYAT RESERVASI
// =====================================================

function History({ reservations }) {
  return (
    <section className="panel">
      <div className="panel-title">
        <div>
          <h2>Pengajuan Saya</h2>
          <p className="muted">
            Daftar reservasi dan status terbaru.
          </p>
        </div>

        <span className="step-badge">
          {reservations.length}
        </span>
      </div>

      {reservations.length === 0 ? (
        <Empty text="Belum ada riwayat reservasi." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama Mahasiswi</th>
                <th>Kamar</th>
                <th>Tanggal</th>
                <th>Tamu</th>
                <th>Status</th>
                <th>Tiket</th>
              </tr>
            </thead>

            <tbody>
              {reservations.map(reservation => (
                <tr key={reservation.id}>
                  <td>
                    <b>{reservation.student_name}</b>
                    <small className="cell-sub">
                      Wali: {reservation.guardian_name}
                    </small>
                  </td>

                  <td>
                    {reservation.rooms?.name || '—'}
                  </td>

                  <td>
                    {reservation.check_in} – {reservation.check_out}
                  </td>

                  <td>{reservation.guest_count}</td>

                  <td>
                    <Status status={reservation.status} />
                  </td>

                  <td>
                    <button
                      className="text-btn"
                      onClick={() => window.print()}
                    >
                      Lihat tiket
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// =====================================================
// ADMIN AREA
// =====================================================

function AdminArea() {
  const {
    reservations,
    rooms,
    profiles,
    refresh,
    demo
  } = useApp();

  const [tab, setTab] = useState(
    new URLSearchParams(location.search).get('tab') ||
    'reservasi'
  );

  useEffect(() => {
    const handlePopState = () => {
      setTab(
        new URLSearchParams(location.search).get('tab') ||
        'reservasi'
      );
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  function changeTab(value) {
    setTab(value);
    history.pushState({}, '', `/admin?tab=${value}`);
  }

  const todayReservations = reservations.filter(
    reservation =>
      reservation.check_in <= today() &&
      reservation.check_out > today() &&
      ['approved', 'checkin'].includes(reservation.status)
  );

  return (
    <Shell admin active={tab}>
      <div className="page-heading">
        <div>
          <p className="eyebrow">PANEL ADMINISTRATOR</p>

          <h1>
            {tab === 'kamar'
              ? 'Kelola Kamar'
              : tab === 'pengguna'
                ? 'Data Pengguna'
                : tab === 'dashboard'
                  ? 'Dashboard Admin'
                  : 'Reservasi Masuk'}
          </h1>

          <p className="muted">
            Kelola data wisma, pengajuan, dan aktivitas tamu.
          </p>
        </div>

        <span className="admin-pill">
          <ShieldCheck size={15} />
          Admin
        </span>
      </div>

      <div className="tabs">
        <button
          className={tab === 'dashboard' ? 'active' : ''}
          onClick={() => changeTab('dashboard')}
        >
          Ringkasan
        </button>

        <button
          className={tab === 'reservasi' ? 'active' : ''}
          onClick={() => changeTab('reservasi')}
        >
          Reservasi
        </button>

        <button
          className={tab === 'pengguna' ? 'active' : ''}
          onClick={() => changeTab('pengguna')}
        >
          Data Pengguna
        </button>

        <button
          className={tab === 'kamar' ? 'active' : ''}
          onClick={() => changeTab('kamar')}
        >
          Kamar
        </button>
      </div>

      {tab === 'kamar' ? (
        <RoomManager
          rooms={rooms}
          refresh={refresh}
          demo={demo}
        />
      ) : tab === 'pengguna' ? (
        <UsersTable profiles={profiles} />
      ) : tab === 'dashboard' ? (
        <>
          <Stats
            rooms={rooms}
            reservations={reservations}
            todayReservations={todayReservations}
          />

          <ReservationTable
            reservations={reservations.slice(0, 5)}
            refresh={refresh}
            demo={demo}
            compact
          />
        </>
      ) : (
        <>
          <Stats
            rooms={rooms}
            reservations={reservations}
            todayReservations={todayReservations}
          />

          <ReservationTable
            reservations={reservations}
            refresh={refresh}
            demo={demo}
          />
        </>
      )}
    </Shell>
  );
}

// =====================================================
// DATA PENGGUNA
// =====================================================

function UsersTable({ profiles }) {
  return (
    <section className="panel">
      <div className="panel-title">
        <div>
          <h2>Daftar akun terdaftar</h2>
          <p className="muted">
            Nama pengguna yang sudah masuk atau terdaftar di WismaIn.
          </p>
        </div>

        <span className="step-badge">
          {profiles.length}
        </span>
      </div>

      {profiles.length === 0 ? (
        <Empty text="Belum ada akun pengguna." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama pengguna</th>
                <th>Username</th>
                <th>Email</th>
                <th>Peran</th>
                <th>Bergabung</th>
              </tr>
            </thead>

            <tbody>
              {profiles.map(profile => (
                <tr key={profile.id}>
                  <td>
                    <b>
                      {profile.full_name || 'Nama belum diisi'}
                    </b>
                  </td>

                  <td>{profile.username || '—'}</td>
                  <td>{profile.email || '—'}</td>

                  <td>
                    <span
                      className={`status ${
                        profile.role === 'admin'
                          ? 'status-approved'
                          : 'status-completed'
                      }`}
                    >
                      {profile.role === 'admin' ? 'Admin' : 'User'}
                    </span>
                  </td>

                  <td>
                    {profile.created_at
                      ? new Date(profile.created_at).toLocaleDateString('id-ID')
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// =====================================================
// STATISTIK ADMIN
// =====================================================

function Stats({
  rooms,
  reservations,
  todayReservations
}) {
  return (
    <div className="stats-grid">
      <Stat
        icon={BedDouble}
        label="Total kamar"
        value={rooms.length}
        hint="Terdaftar di sistem"
      />

      <Stat
        icon={DoorOpen}
        label="Kamar tersedia hari ini"
        value={
          rooms.filter(room => room.status === 'available').length
        }
        hint="Status operasional"
      />

      <Stat
        icon={Clock3}
        label="Menunggu verifikasi"
        value={
          reservations.filter(
            reservation => reservation.status === 'pending'
          ).length
        }
        hint="Perlu ditinjau"
      />

      <Stat
        icon={Users}
        label="Tamu sedang menginap"
        value={todayReservations.length}
        hint="Reservasi aktif hari ini"
      />
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint }) {
  return (
    <div className="stat-card">
      <span className="stat-icon">
        <Icon size={19} />
      </span>

      <div>
        <small>{label}</small>
        <strong>{value}</strong>
        <span>{hint}</span>
      </div>
    </div>
  );
}

// =====================================================
// TABEL RESERVASI ADMIN
// =====================================================

function ReservationTable({
  reservations,
  refresh,
  demo,
  compact = false
}) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);

  const { setNotice } = useApp();

  const filtered = useMemo(() => {
    return reservations.filter(reservation => {
      const matchesStatus =
        filter === 'all' || reservation.status === filter;

      const searchText = [
        reservation.student_name,
        reservation.guardian_name,
        reservation.rooms?.name || ''
      ]
        .join(' ')
        .toLowerCase();

      return (
        matchesStatus &&
        searchText.includes(search.toLowerCase())
      );
    });
  }, [reservations, filter, search]);

  async function changeStatus(id, status) {
    if (!supabase) {
      setNotice(
        'Mode pratinjau: perubahan status tidak disimpan.'
      );
      return;
    }

    setBusy(true);

    try {
      const { error } = await supabase
        .from('reservations')
        .update({ status })
        .eq('id', id);

      if (error) throw error;

      setNotice('Status reservasi diperbarui.');

      await refresh();

    } catch (error) {
      setNotice(error.message || 'Gagal memperbarui status.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-title">
        <div>
          <h2>
            {compact
              ? 'Reservasi terbaru'
              : 'Daftar reservasi masuk'}
          </h2>

          <p className="muted">
            Nama pemohon dan detail setiap pengajuan reservasi.
          </p>
        </div>

        <span className="step-badge">
          {filtered.length}
        </span>
      </div>

      <div className="table-tools">
        <div className="searchbox">
          <Search size={16} />

          <input
            placeholder="Cari nama wali / mahasiswi..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="filterbox">
          <Filter size={16} />

          <select
            value={filter}
            onChange={e => setFilter(e.target.value)}
          >
            <option value="all">Semua status</option>

            {Object.entries(statusText)
              .filter(([key]) =>
                ['pending', 'approved', 'checkin', 'completed', 'rejected'].includes(key)
              )
              .map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
          </select>

          <ChevronDown size={14} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Empty text="Tidak ada data reservasi yang cocok." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama pemohon / Mahasiswi</th>
                <th>Wali & hubungan</th>
                <th>Kamar</th>
                <th>Tanggal kunjungan</th>
                <th>Tamu</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map(reservation => (
                <tr key={reservation.id}>
                  <td>
                    <b>{reservation.guardian_name}</b>

                    <small className="cell-sub">
                      Mahasiswi: {reservation.student_name}
                    </small>
                  </td>

                  <td>
                    {reservation.guardian_name}

                    <small className="cell-sub">
                      {reservation.relationship}
                    </small>
                  </td>

                  <td>
                    {reservation.rooms?.name ||
                      roomsName(reservation.room_id)}
                  </td>

                  <td>
                    {reservation.check_in}

                    <small className="cell-sub">
                      s.d. {reservation.check_out}
                    </small>
                  </td>

                  <td>{reservation.guest_count}</td>

                  <td>
                    <Status status={reservation.status} />
                  </td>

                  <td>
                    <div className="action-group">
                      <button
                        className="mini-btn"
                        onClick={() => setSelected(reservation)}
                        title="Detail"
                      >
                        <Eye size={15} />
                      </button>

                      <select
                        aria-label="Ubah status"
                        value={reservation.status}
                        disabled={busy}
                        onChange={e =>
                          changeStatus(
                            reservation.id,
                            e.target.value
                          )
                        }
                      >
                        {Object.entries(statusText)
                          .filter(([key]) =>
                            [
                              'pending',
                              'approved',
                              'checkin',
                              'completed',
                              'rejected'
                            ].includes(key)
                          )
                          .map(([key, value]) => (
                            <option value={key} key={key}>
                              {value}
                            </option>
                          ))}
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <ReservationDetail
          r={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}

function roomsName(id) {
  return (
    demoRooms.find(room => room.id === id)?.name || '—'
  );
}

// =====================================================
// DETAIL RESERVASI
// =====================================================

function ReservationDetail({ r, onClose }) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    let active = true;

    async function loadIdentity() {
      if (!r.identity_path || !supabase) return;

      const { data, error } = await supabase.storage
        .from('ktp-uploads')
        .createSignedUrl(r.identity_path, 300);

      if (error) {
        console.error('Gagal membuka foto identitas:', error);
        return;
      }

      if (active) {
        setUrl(data?.signedUrl || '');
      }
    }

    loadIdentity();

    return () => {
      active = false;
    };
  }, [r]);

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
    >
      <div
        className="modal"
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">DETAIL PENGAJUAN</p>
            <h2>Reservasi {r.student_name}</h2>
          </div>

          <button
            className="icon-btn"
            onClick={onClose}
          >
            <X />
          </button>
        </div>

        <div className="detail-grid">
          <div>
            <small>Nama wali</small>
            <b>{r.guardian_name}</b>
          </div>

          <div>
            <small>Hubungan</small>
            <b>{r.relationship}</b>
          </div>

          <div>
            <small>Check-in</small>
            <b>{r.check_in}</b>
          </div>

          <div>
            <small>Check-out</small>
            <b>{r.check_out}</b>
          </div>

          <div>
            <small>Jumlah tamu</small>
            <b>{r.guest_count}</b>
          </div>

          <div>
            <small>Status</small>
            <Status status={r.status} />
          </div>

          <div className="detail-wide">
            <small>Catatan</small>
            <b>{r.notes || 'Tidak ada catatan.'}</b>
          </div>
        </div>

        <div className="identity-preview">
          <b>Foto KTP / Identitas</b>

          {url ? (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              <img src={url} alt="Foto identitas" />
            </a>
          ) : (
            <p className="muted">
              Tidak ada foto identitas yang diunggah.
            </p>
          )}
        </div>

        <button
          className="btn btn-primary full"
          onClick={onClose}
        >
          Tutup detail
        </button>
      </div>
    </div>
  );
}

// =====================================================
// KELOLA KAMAR
// =====================================================

function RoomManager({ rooms, refresh, demo }) {
  const [editing, setEditing] = useState(null);

  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState(2);
  const [facilities, setFacilities] = useState('');
  const [status, setStatus] = useState('available');

  const { setNotice } = useApp();

  function start(room) {
    setEditing(room?.id || 'new');

    setName(room?.name || '');
    setCapacity(room?.capacity || 2);
    setFacilities(room?.facilities || '');
    setStatus(room?.status || 'available');
  }

  async function save(e) {
    e.preventDefault();

    if (!supabase) {
      setNotice(
        'Mode pratinjau: data kamar tidak disimpan.'
      );
      return;
    }

    if (!name.trim()) {
      setNotice('Nama kamar harus diisi.');
      return;
    }

    const payload = {
      name: name.trim(),
      capacity: Number(capacity),
      facilities: facilities.trim(),
      status
    };

    try {
      const query =
        editing === 'new'
          ? supabase.from('rooms').insert(payload)
          : supabase
              .from('rooms')
              .update(payload)
              .eq('id', editing);

      const { error } = await query;

      if (error) throw error;

      setNotice('Data kamar berhasil disimpan.');
      setEditing(null);

      await refresh();

    } catch (error) {
      setNotice(error.message || 'Gagal menyimpan kamar.');
    }
  }

  async function remove(id) {
    if (!supabase) {
      setNotice('Supabase belum terhubung.');
      return;
    }

    if (!confirm('Hapus kamar ini?')) return;

    try {
      const { error } = await supabase
        .from('rooms')
        .delete()
        .eq('id', id);

      if (error) throw error;

      setNotice('Kamar berhasil dihapus.');

      await refresh();

    } catch (error) {
      setNotice(error.message || 'Gagal menghapus kamar.');
    }
  }

  return (
    <>
      <div className="room-toolbar">
        <p className="muted">
          Atur nama kamar, kapasitas, fasilitas, dan status operasional.
        </p>

        <button
          className="btn btn-primary"
          onClick={() => start(null)}
        >
          <Plus size={17} />
          Tambah kamar
        </button>
      </div>

      <div className="rooms-grid">
        {rooms.map(room => (
          <div className="room-card" key={room.id}>
            <div className="room-card-top">
              <span className="room-card-icon">
                <BedDouble />
              </span>

              <Status
                status={
                  room.status === 'maintenance'
                    ? 'maintenance'
                    : room.status === 'available'
                      ? 'available'
                      : 'full'
                }
              />
            </div>

            <h3>{room.name}</h3>

            <p>
              {room.facilities || 'Belum ada fasilitas'}
            </p>

            <div className="room-card-bottom">
              <span>
                <Users size={15} />
                Kapasitas {room.capacity} tamu
              </span>

              <div>
                <button
                  className="mini-btn"
                  onClick={() => start(room)}
                >
                  <span className="sr-only">Edit</span>
                  ✎
                </button>

                {!demo && (
                  <button
                    className="mini-btn danger"
                    onClick={() => remove(room.id)}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div
          className="modal-backdrop"
          onClick={() => setEditing(null)}
        >
          <div
            className="modal"
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-head">
              <h2>
                {editing === 'new'
                  ? 'Tambah kamar'
                  : 'Edit kamar'}
              </h2>

              <button
                className="icon-btn"
                onClick={() => setEditing(null)}
              >
                <X />
              </button>
            </div>

            <form
              className="stack-form"
              onSubmit={save}
            >
              <div>
                <label>Nama kamar</label>

                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label>Kapasitas tamu</label>

                <input
                  type="number"
                  min="1"
                  value={capacity}
                  onChange={e => setCapacity(e.target.value)}
                  required
                />
              </div>

              <div>
                <label>Fasilitas</label>

                <textarea
                  value={facilities}
                  onChange={e => setFacilities(e.target.value)}
                />
              </div>

              <div>
                <label>Status kamar</label>

                <select
                  value={status}
                  onChange={e => setStatus(e.target.value)}
                >
                  <option value="available">Tersedia</option>
                  <option value="maintenance">Perbaikan</option>
                </select>
              </div>

              <button className="btn btn-primary full">
                Simpan kamar
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// =====================================================
// KOMPONEN UMUM
// =====================================================

function Status({ status }) {
  const label =
    statusText[status] || 'Tidak tersedia';

  return (
    <span className={`status status-${status}`}>
      {label}
    </span>
  );
}

function Empty({ text }) {
  return (
    <div className="empty-state">
      <span>
        <ClipboardList />
      </span>

      <b>{text}</b>

      <small>
        Data akan tampil di sini setelah tersedia.
      </small>
    </div>
  );
}

// =====================================================
// RENDER
// =====================================================

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
