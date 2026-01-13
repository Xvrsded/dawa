"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import Link from "next/link";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [techRedirect, setTechRedirect] = useState<string | null>(null);
  const [isMonitoringModalOpen, setIsMonitoringModalOpen] = useState(false);
  const [monitoringPin, setMonitoringPin] = useState("");
  const [monitoringError, setMonitoringError] = useState("");
  const [monitoringSubmitting, setMonitoringSubmitting] = useState(false);
  const router = useRouter();
  const { login } = useAuth();

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("monitoring") === "1") {
        setMonitoringPin("");
        setMonitoringError("");
        setIsMonitoringModalOpen(true);
      }
    } catch {
      // ignore URL parsing errors
    }
  }, []);

  const handleMonitoringAccess = () => {
    setMonitoringPin("");
    setMonitoringError("");
    setIsMonitoringModalOpen(true);
  };

  const handleMonitoringConfirm = async () => {
    setMonitoringError("");
    const pin = monitoringPin.trim();
    if (!pin) {
      setMonitoringError("PIN wajib diisi");
      return;
    }

    setMonitoringSubmitting(true);
    try {
      const res = await fetch("/api/management-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", pin }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || json?.error || "PIN yang Anda masukkan salah.");
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("monitoring_access_granted", "1");
      }
      setIsMonitoringModalOpen(false);
      setMonitoringPin("");
      setMonitoringError("");
      router.push("/monitoring");
    } catch (e: any) {
      setMonitoringError(e?.message || "PIN yang Anda masukkan salah.");
    } finally {
      setMonitoringSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const success = await login(username, password);

      if (success) {
        // Wait a bit to ensure localStorage is updated
        await new Promise((resolve) => setTimeout(resolve, 100));

        // Redirect based on role (DB-driven roles)
        const userDataStr = localStorage.getItem("user");
        if (!userDataStr) {
          setError("Gagal mendapatkan data user");
          setIsLoading(false);
          return;
        }

        const userData = JSON.parse(userDataStr);
        const role = userData?.role
          ? String(userData.role).toLowerCase().trim()
          : "";

        // Normalize role for comparison - handle various formats
        const normalizedRole = role.replace(/\s+/g, " ").trim();

        // Check for management role (with various possible formats)
        if (
          normalizedRole === "super admin" ||
          normalizedRole === "superadmin"
        ) {
          router.push("/admin/data-master/user");
        } else if (
          normalizedRole === "management" ||
          normalizedRole.includes("management")
        ) {
          router.push("/dashboard");
        } else if (
          normalizedRole === "penjaga outlet" ||
          normalizedRole === "penjagaoutlet" ||
          normalizedRole.includes("penjaga")
        ) {
          router.push("/cashier/POS");
        } else if (
          normalizedRole === "warehouse" ||
          normalizedRole === "central-kitchen-warehouse" ||
          normalizedRole === "centralkitchenwarehouse" ||
          normalizedRole.includes("warehouse")
        ) {
          router.push("/central-kitchen-warehouse");
        } else if (
          normalizedRole === "teknisi" ||
          normalizedRole === "technician" ||
          normalizedRole.includes("teknisi")
        ) {
          router.push("/technician");
        } else {
          // Default fallback: jika role tidak dikenali, arahkan ke dashboard management
          console.warn(
            "Unknown role, redirecting to management dashboard:",
            normalizedRole
          );
          router.push("/dashboard");
        }
      } else {
        try {
          const blocked = localStorage.getItem("blocked_role");
          const redirectUrl = localStorage.getItem("blocked_role_redirect");
          const loginError = localStorage.getItem("login_error");

          if (blocked === "technician" && redirectUrl) {
            setTechRedirect(redirectUrl);
            setError("Login teknisi dipindahkan ke platform terpisah.");
          } else if (loginError) {
            setError(loginError);
            localStorage.removeItem("login_error");
          } else {
            setError("Username atau password salah");
          }
          localStorage.removeItem("blocked_role");
          localStorage.removeItem("blocked_role_redirect");
        } catch {
          setError("Username atau password salah");
        }
      }
    } catch (err) {
      setError("Terjadi kesalahan saat login");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1283e3] via-[#0f6bb8] to-[#0a5a9a] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-white/10 rounded-full animate-pulse"></div>
        <div
          className="absolute -bottom-40 -left-40 w-96 h-96 bg-white/5 rounded-full animate-bounce"
          style={{ animationDuration: "3s" }}
        ></div>
        <div
          className="absolute top-1/2 left-1/4 w-4 h-4 bg-white/20 rounded-full animate-ping"
          style={{ animationDelay: "1s" }}
        ></div>
        <div
          className="absolute top-1/3 right-1/3 w-6 h-6 bg-white/15 rounded-full animate-ping"
          style={{ animationDelay: "2s" }}
        ></div>
        <div
          className="absolute bottom-1/3 left-1/2 w-3 h-3 bg-white/25 rounded-full animate-ping"
          style={{ animationDelay: "0.5s" }}
        ></div>
      </div>

      <div className="w-full max-w-6xl relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          {/* Logo/Header - Left Side */}
          <div className="text-center lg:text-left animate-fade-in-up">
            <div className="flex flex-col lg:flex-row items-center lg:items-start gap-6">
              {/* Brand Tile with animated glow/border */}
              <div className="relative group animate-float">
                {/* soft glow */}
                <div className="absolute -inset-2 rounded-[30px] bg-gradient-to-br from-[#77c4ff] via-[#5fd0ff] to-[#38e0ff] opacity-40 blur-lg group-hover:opacity-60 transition" />
                {/* gradient border container */}
                <div className="relative w-24 h-24 p-[6px] rounded-3xl bg-gradient-to-br from-white/40 via-white/25 to-white/10 backdrop-blur-md shadow-[0_12px_35px_rgba(10,90,154,0.35)]">
                  <div className="w-full h-full rounded-[22px] bg-white/95 flex items-center justify-center">
                    <Image
                      src="/images/logos/logo1.png"
                      alt="Le kasira Logo"
                      width={64}
                      height={64}
                      className="w-14 h-14 object-contain drop-shadow-sm"
                      priority
                    />
                  </div>
                </div>
                {/* subtle ring pulse */}
                <div className="pointer-events-none absolute inset-0 rounded-[30px] ring-2 ring-white/40 animate-pulse/slow" />
              </div>
              <div>
                <h1
                  className="text-5xl lg:text-6xl font-bold text-white mb-4 animate-fade-in-up"
                  style={{ animationDelay: "0.2s" }}
                >
                  Login
                </h1>
                <p
                  className="text-white/90 text-xl lg:text-2xl animate-fade-in-up"
                  style={{ animationDelay: "0.4s" }}
                >
                  Silakan masuk ke akun Anda
                </p>
                <div
                  className="mt-6 animate-fade-in-up"
                  style={{ animationDelay: "0.6s" }}
                >
                  <div className="flex flex-wrap gap-4 justify-center lg:justify-start">
                    <div className="flex items-center text-white/80">
                      <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                      <span className="text-sm">Management Dashboard</span>
                    </div>
                    <div className="flex items-center text-white/80">
                      <div className="w-2 h-2 bg-blue-400 rounded-full mr-2"></div>
                      <span className="text-sm">Cashier Interface</span>
                    </div>
                    <div className="flex items-center text-white/80">
                      <div className="w-2 h-2 bg-purple-400 rounded-full mr-2"></div>
                      <span className="text-sm">Central Kitchen Warehouse</span>
                    </div>
                  </div>
                </div>
                <div
                  className="mt-6 animate-fade-in-up"
                  style={{ animationDelay: "0.6s" }}
                >
                  <div className="flex flex-wrap gap-4 justify-center lg:justify-start">
                    <div className="flex items-center text-white/80">
                      <span className="text-sm">Dapatkan informsi terkini seputar aplikasi bisnis dan AI hanya di <Link href='https://leeasy.id/'>Leeasy.id</Link></span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Login Form - Right Side */}
          <div className="bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl p-8 animate-slide-up border border-white/20">
            <form onSubmit={handleLogin} className="space-y-6">
              <div
                className="animate-fade-in-up"
                style={{ animationDelay: "0.6s" }}
              >
                <label
                  htmlFor="username"
                  className="text-sm font-bold text-gray-800 mb-3 flex items-center"
                >
                  <svg
                    className="w-4 h-4 mr-2 text-[#1283e3]"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-4 py-4 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-[#1283e3]/20 focus:border-[#1283e3] outline-none transition-all duration-300 text-gray-900 placeholder-gray-400 hover:border-[#1283e3]/50 focus:scale-[1.02]"
                  placeholder="Masukkan username"
                  required
                />
              </div>

              <div
                className="animate-fade-in-up"
                style={{ animationDelay: "0.8s" }}
              >
                <label
                  htmlFor="password"
                  className="text-sm font-bold text-gray-800 mb-3 flex items-center"
                >
                  <svg
                    className="w-4 h-4 mr-2 text-[#1283e3]"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-4 pr-12 border-2 border-gray-200 rounded-2xl focus:ring-4 focus:ring-[#1283e3]/20 focus:border-[#1283e3] outline-none transition-all duration-300 text-gray-900 placeholder-gray-400 hover:border-[#1283e3]/50 focus:scale-[1.02]"
                    placeholder="Masukkan password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#1283e3] transition-colors duration-200 focus:outline-none"
                  >
                    <span className="relative block w-5 h-5">
                      {/* Eye Open */}
                      <svg
                        className={`absolute inset-0 w-5 h-5 transition-all duration-200 ease-out ${
                          showPassword
                            ? "opacity-100 rotate-0 scale-100"
                            : "opacity-0 -rotate-90 scale-90"
                        }`}
                        fill="currentColor"
                        viewBox="0 0 20 20"
                        aria-hidden={!showPassword}
                      >
                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                        <path
                          fillRule="evenodd"
                          d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                      {/* Eye Off */}
                      <svg
                        className={`absolute inset-0 w-5 h-5 transition-all duration-200 ease-out ${
                          showPassword
                            ? "opacity-0 rotate-90 scale-90"
                            : "opacity-100 rotate-0 scale-100"
                        }`}
                        fill="currentColor"
                        viewBox="0 0 20 20"
                        aria-hidden={showPassword}
                      >
                        <path
                          fillRule="evenodd"
                          d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z"
                          clipRule="evenodd"
                        />
                        <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                      </svg>
                    </span>
                  </button>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border-2 border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm animate-shake">
                  <div className="flex items-center">
                    <svg
                      className="w-4 h-4 mr-2"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                        clipRule="evenodd"
                      />
                    </svg>
                    {error}
                  </div>
                </div>
              )}

              {techRedirect && (
                <div className="mt-3 p-4 bg-blue-50 border-2 border-blue-200 text-blue-800 rounded-xl text-sm">
                  <div className="flex items-center justify-between">
                    <span>Silakan login teknisi di platform berikut:</span>
                    <a
                      href={techRedirect}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-3 px-3 py-1 rounded-lg bg-[#1283e3] text-white hover:bg-[#0f6bb8] transition-colors"
                    >
                      Buka dawa-kring.leeasy.id
                    </a>
                  </div>
                </div>
              )}

              <div
                className="animate-fade-in-up space-y-3"
                style={{ animationDelay: "1s" }}
              >
                <div className="relative group">
                  {/* Outer animated glow */}
                  <div className="absolute -inset-0.5 rounded-3xl bg-gradient-to-r from-[#4facfe] via-[#2ac7ff] to-[#00f2fe] opacity-70 blur-lg transition duration-500 group-hover:opacity-100 group-hover:blur-xl"></div>
                  {/* Button */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="relative w-full rounded-3xl bg-gradient-to-r from-[#1283e3] via-[#1376ce] to-[#0f6bb8] text-white py-4 font-semibold text-lg shadow-[0_10px_30px_rgba(18,131,227,0.35)] ring-1 ring-white/10 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-[0_18px_40px_rgba(18,131,227,0.45)] hover:scale-[1.02] active:scale-[0.98] overflow-hidden focus:outline-none focus:ring-4 focus:ring-[#1283e3]/30 focus:ring-offset-2 focus:ring-offset-white"
                  >
                    {/* glossy overlay */}
                    <div className="pointer-events-none absolute inset-x-2 top-0 h-1/2 rounded-t-3xl bg-white/5" />
                    <span className="relative z-10 flex items-center justify-center tracking-wide">
                      {isLoading ? (
                        <>
                          <svg
                            className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            ></circle>
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            ></path>
                          </svg>
                          Memproses...
                        </>
                      ) : (
                        <>
                          <span className="font-bold tracking-wide">Masuk</span>
                          <svg
                            className="w-5 h-5 ml-2 transition-transform duration-300 group-hover:translate-x-1"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </>
                      )}
                    </span>
                    {/* Shine sweep */}
                    <div className="pointer-events-none absolute inset-0 translate-x-[-120%] group-hover:translate-x-[120%] transition-transform duration-700">
                      <div className="h-full w-1/3 bg-white/25 blur-2xl rotate-12" />
                    </div>
                    {/* subtle ripple on active */}
                    <span className="pointer-events-none absolute inset-0 rounded-3xl scale-0 opacity-0 group-active:scale-100 group-active:opacity-40 transition-transform duration-300 bg-white"></span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleMonitoringAccess}
                  className="w-full mt-1 text-sm font-semibold text-[#1283e3] hover:text-[#0f6bb8] bg-white border border-[#cfe5f9] rounded-2xl py-2.5 shadow-sm hover:shadow-md transition-colors transition-shadow duration-200"
                >
                  Akses Monitoring (PIN Khusus)
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
      {isMonitoringModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white/95 rounded-2xl shadow-2xl w-full max-w-sm p-6 border border-slate-200 animate-slide-up">
            <h2 className="text-lg font-semibold text-slate-900 mb-1 text-center">
              Akses Monitoring
            </h2>
            <p className="text-xs text-slate-500 mb-4 text-center">
              Masukkan PIN khusus untuk masuk ke halaman monitoring.
            </p>

            <label className="block text-xs font-semibold text-slate-700 mb-2">
              PIN Monitoring
            </label>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              value={monitoringPin}
              onChange={(e) => {
                const onlyNumbers = e.target.value.replace(/\D/g, "");
                setMonitoringPin(onlyNumbers);
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3]/30 focus:border-[#1283e3] text-sm mb-2 tracking-[0.3em] text-center text-slate-900 placeholder-slate-400"
              placeholder="Masukkan PIN"
              maxLength={6}
            />

            {monitoringError && (
              <div className="mb-3 text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
                {monitoringError}
              </div>
            )}

            <div className="mt-4 flex justify-between gap-3 text-sm">
              <button
                type="button"
                onClick={() => {
                  setIsMonitoringModalOpen(false);
                  setMonitoringPin("");
                  setMonitoringError("");
                }}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleMonitoringConfirm}
                disabled={monitoringSubmitting}
                className="flex-1 py-2.5 rounded-xl bg-[#1283e3] text-white font-semibold hover:bg-[#0f6bb8] shadow-md hover:shadow-lg transition-colors"
              >
                {monitoringSubmitting ? "Memeriksa..." : "Konfirmasi"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
