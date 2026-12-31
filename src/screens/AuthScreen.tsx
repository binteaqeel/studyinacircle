import { useState, FormEvent } from 'react';
import { ArrowRight, Check, BookOpen } from 'lucide-react';
import { CAMPUS_LIBRARY_PHOTO } from '../data/sessions';

interface AuthScreenProps {
  mode: 'welcome' | 'signin';
  onSwitchMode: (mode: 'welcome' | 'signin') => void;
  onAuthSubmit: (payload: {
    kind: 'register' | 'login';
    fullName: string;
    email: string;
    password: string;
  }) => Promise<string | null>;
  onInfoNotice: (message: string) => void;
}

export function AuthScreen({
  mode,
  onSwitchMode,
  onAuthSubmit,
  onInfoNotice,
}: AuthScreenProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const isWelcome = mode === 'welcome';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Please enter a valid university email address.');
      return;
    }

    if (isWelcome) {
      if (!fullName.trim()) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (password.length < 8 || !/\d/.test(password)) {
        setErrorMsg('Password must be at least 8 characters and include a number.');
        return;
      }
      if (!agreedTerms) {
        setErrorMsg('Please agree to the Terms of Service and Privacy Policy.');
        return;
      }
      setSubmitting(true);
      const err = await onAuthSubmit({
        kind: 'register',
        fullName: fullName.trim(),
        email: trimmedEmail,
        password,
      });
      setSubmitting(false);
      if (err) setErrorMsg(err);
    } else {
      if (!password) {
        setErrorMsg('Please enter your password.');
        return;
      }
      setSubmitting(true);
      const err = await onAuthSubmit({
        kind: 'login',
        fullName: '',
        email: trimmedEmail,
        password,
      });
      setSubmitting(false);
      if (err) setErrorMsg(err);
    }
  }

  return (
    <main className="max-w-[1280px] mx-auto px-6 sm:px-10 py-8 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
        {/* Left Deep Forest Green Showcase Card */}
        <section className="lg:col-span-6 bg-[#1D5639] text-white rounded-2xl p-8 sm:p-11 flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#C9DEC9]">
              LESS STUDYING ALONE. MORE GETTING THERE.
            </p>
            <h1
              className="font-editorial text-[36px] sm:text-[44px] leading-[1.12] font-normal tracking-[-0.01em] mt-6 text-white"
              style={{ textWrap: 'balance' }}
            >
              Big ideas grow
              <br />
              in good company.
            </h1>
            <p className="mt-5 text-[15px] leading-[1.6] text-[#DFECE0] max-w-md">
              Find your study people. Make a plan.
              <br />
              Learn something new, together.
            </p>

            {/* Campus Library Group Photo */}
            <div className="mt-8 rounded-xl overflow-hidden bg-[#15422B] border border-white/10 aspect-[4/3]">
              {!photoFailed ? (
                <img
                  src={CAMPUS_LIBRARY_PHOTO}
                  alt="Three university students smiling and studying together at a sunlit library table"
                  referrerPolicy="no-referrer"
                  onError={() => setPhotoFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#236342] to-[#16422B]">
                  <BookOpen className="w-10 h-10 text-[#DCE9C6] mb-3" />
                  <p className="font-editorial text-lg text-white">
                    Karachi Institute of Economics and Technology Library
                  </p>
                  <p className="text-xs text-[#C9DEC9] mt-1">
                    Collaborative campus study spaces
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-1">
            <p className="font-editorial text-[22px] sm:text-[24px] leading-snug text-white">
              Different strengths. Shared progress.
            </p>
            <p className="mt-2 text-[12px] text-[#C9DEC9]">
              Built for students, connected by campus.
            </p>
          </div>
        </section>

        {/* Right Form Panel */}
        <section className="lg:col-span-6 flex items-center justify-center py-4 lg:py-8">
          <div className="w-full max-w-[440px]">
            {/* Segmented Mode Switcher */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 bg-[#EFF2EA] p-1 rounded-xl border border-[#E6E9DF]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isWelcome}
                onClick={() => {
                  setErrorMsg(null);
                  onSwitchMode('welcome');
                }}
                className={`py-2.5 text-[13px] rounded-lg whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  isWelcome
                    ? 'bg-white text-[#1D5639] font-semibold shadow-xs'
                    : 'text-[#5E6860] hover:text-[#1F2922] font-medium'
                }`}
              >
                Create account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isWelcome}
                onClick={() => {
                  setErrorMsg(null);
                  onSwitchMode('signin');
                }}
                className={`py-2.5 text-[13px] rounded-lg whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  !isWelcome
                    ? 'bg-white text-[#1F2922] font-semibold shadow-xs'
                    : 'text-[#5E6860] hover:text-[#1F2922] font-medium'
                }`}
              >
                Sign in
              </button>
            </div>

            {/* Heading */}
            <div className="mt-9">
              <h2 className="font-editorial text-[34px] leading-[1.15] text-[#1F2922] font-normal">
                {isWelcome ? 'Your people are here.' : 'Welcome back.'}
              </h2>
              <p className="mt-2 text-[14px] text-[#5E6860]">
                {isWelcome
                  ? 'Join your campus with your academic credentials.'
                  : 'Sign in with your university email to access your study circle.'}
              </p>
            </div>

            {/* Auth Form */}
            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              {isWelcome && (
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-3 text-[14px] text-[#1F2922] transition-colors"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  University email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@university.edu"
                  className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-3 text-[14px] text-[#1F2922] transition-colors"
                />
                {isWelcome && (
                  <p className="mt-1.5 text-[11px] text-[#646E66]">
                    Use your .edu email to verify your campus.
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="auth-password"
                    className="block text-[12px] font-semibold text-[#1F2922]"
                  >
                    Password
                  </label>
                  {!isWelcome && (
                    <button
                      type="button"
                      onClick={() =>
                        onInfoNotice(
                          'Enter the email and password you used when creating your account.'
                        )
                      }
                      className="text-[12px] font-medium text-[#1D5639] hover:underline cursor-pointer"
                    >
                      Need help signing in?
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={isWelcome ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-3 text-[14px] text-[#1F2922] tracking-wider transition-colors"
                />
                {isWelcome && (
                  <p className="mt-1.5 text-[11px] text-[#646E66]">
                    At least 8 characters, including a number.
                  </p>
                )}
              </div>

              {/* Checkbox */}
              {isWelcome ? (
                <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={agreedTerms}
                    onClick={() => setAgreedTerms((prev) => !prev)}
                    className={`w-4 h-4 rounded-[4px] flex items-center justify-center border transition-colors shrink-0 cursor-pointer ${
                      agreedTerms
                        ? 'bg-[#5B665D] border-[#5B665D] text-white'
                        : 'bg-white border-[#C5CCC2]'
                    }`}
                  >
                    {agreedTerms && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  <span className="text-[12px] text-[#3B453D]">
                    I agree to the Terms of Service and Privacy Policy.
                  </span>
                </label>
              ) : (
                <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={keepSignedIn}
                    onClick={() => setKeepSignedIn((prev) => !prev)}
                    className={`w-4 h-4 rounded-[4px] flex items-center justify-center border transition-colors shrink-0 cursor-pointer ${
                      keepSignedIn
                        ? 'bg-[#5B665D] border-[#5B665D] text-white'
                        : 'bg-white border-[#C5CCC2]'
                    }`}
                  >
                    {keepSignedIn && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  <span className="text-[12px] text-[#3B453D]">
                    Keep me signed in on this device
                  </span>
                </label>
              )}

              {errorMsg && (
                <p
                  role="alert"
                  className="text-[12px] font-medium text-[#9A3412] bg-[#FEF3C7]/60 border border-[#F59E0B]/30 rounded-lg px-3.5 py-2.5"
                >
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 bg-[#225A3C] hover:bg-[#19452D] disabled:opacity-70 text-white text-[14px] font-medium py-3.5 px-5 rounded-lg transition-colors cursor-pointer"
              >
                <span>
                  {submitting
                    ? 'Please wait...'
                    : isWelcome
                    ? 'Create my account'
                    : 'Sign in'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Footer Mode Switch Link */}
            <p className="mt-6 text-[12px] text-[#5E6860]">
              {isWelcome ? 'Already part of StudyCircle? ' : 'New to StudyCircle? '}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  onSwitchMode(isWelcome ? 'signin' : 'welcome');
                }}
                className="text-[#1D5639] font-semibold hover:underline cursor-pointer"
              >
                {isWelcome ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
