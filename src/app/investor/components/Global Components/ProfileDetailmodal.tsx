"use client";

interface ProfileDetailModalProps {
  showProfileModal: boolean;
  setShowProfileModal: (show: boolean) => void;
  profileEditMode: boolean;
  setProfileEditMode: (edit: boolean) => void;
  profileSubmitting: boolean;
  setProfileSubmitting: (submitting: boolean) => void;
  profileError: string | null;
  setProfileError: (error: string | null) => void;
  profileUsername: string;
  setProfileUsername: (username: string) => void;
  profileFullName: string;
  setProfileFullName: (fullName: string) => void;
  profileEmail: string;
  setProfileEmail: (email: string) => void;
  profilePhone: string;
  setProfilePhone: (phone: string) => void;
  user: any;
  reloadUser: () => Promise<void>;
  avatarBg: string;
  initial: string;
}

export default function ProfileDetailModal({
  showProfileModal,
  setShowProfileModal,
  profileEditMode,
  setProfileEditMode,
  profileSubmitting,
  setProfileSubmitting,
  profileError,
  setProfileError,
  profileUsername,
  setProfileUsername,
  profileFullName,
  setProfileFullName,
  profileEmail,
  setProfileEmail,
  profilePhone,
  setProfilePhone,
  user,
  reloadUser,
  avatarBg,
  initial,
}: ProfileDetailModalProps) {
  if (!showProfileModal) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
        onClick={() => {
          if (!profileSubmitting) {
            setShowProfileModal(false);
            setProfileEditMode(false);
            setProfileError(null);
          }
        }}
      />
      <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[95%]">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!profileEditMode) return;
            if (!user?.id) return;
            if (!profileUsername.trim()) {
              setProfileError("Username wajib diisi");
              return;
            }
            setProfileSubmitting(true);
            setProfileError(null);
            try {
              const res = await fetch("/api/user", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  id: user.id,
                  role_id: null, // Backend will keep existing role if null
                  username: profileUsername.trim(),
                  full_name: profileFullName?.trim() || null,
                  email: profileEmail?.trim() || null,
                  phone: profilePhone?.trim() || null,
                  password: null,
                }),
              });
              const json = await res.json().catch(() => ({}));
              if (!res.ok || json?.error) {
                throw new Error(json?.error || "Gagal mengupdate profil");
              }
              await reloadUser();
              setProfileEditMode(false);
              setShowProfileModal(false);
            } catch (err: any) {
              setProfileError(err?.message || "Gagal mengupdate profil");
            } finally {
              setProfileSubmitting(false);
            }
          }}
        >
          <div className="relative bg-white rounded-3xl shadow-2xl border border-[#e6eef7] overflow-hidden transform transition-all duration-500 ease-out">
            {/* Header with animated gradient */}
            <div className="relative h-28 bg-gradient-to-br from-[#1283e3] via-[#0f6bb8] to-[#1a7fc4] bg-[length:300%_300%] animate-gradient-shift text-white">
              <div className="absolute inset-0 bg-black/10"></div>
              <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/20"></div>
              
              {/* Close button */}
              <button
                type="button"
                onClick={() => {
                  if (!profileSubmitting) {
                    setShowProfileModal(false);
                    setProfileEditMode(false);
                    setProfileError(null);
                  }
                }}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/30 transition-all duration-200 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            {/* Profile section */}
            <div className="relative px-6 pb-6">
              {/* Avatar */}
              <div className="absolute -top-12 left-1/2 -translate-x-1/2">
                <div
                  className="w-24 h-24 rounded-full flex items-center justify-center text-white text-3xl font-bold shadow-xl ring-4 ring-white transition-all duration-300 hover:shadow-2xl hover:scale-105"
                  style={{ backgroundColor: avatarBg }}
                >
                  {initial}
                </div>
                {/* Edit indicator */}
                {profileEditMode && (
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center text-white text-xs">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                    </svg>
                  </div>
                )}
              </div>
              
              {/* User info */}
              <div className="text-center pt-14 pb-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-1">
                  {(user?.full_name || user?.username) ?? "-"}
                </h2>
                <div className="inline-flex items-center px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-sm font-semibold">
                  {user?.role || "-"}
                </div>
              </div>

              {/* Form fields */}
              <div className="space-y-4">
                <div className="group">
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Nama Lengkap
                  </label>
                  {profileEditMode ? (
                    <input
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900 placeholder-gray-400"
                      value={profileFullName}
                      onChange={(e) => setProfileFullName(e.target.value)}
                      disabled={profileSubmitting}
                      placeholder="Masukkan nama lengkap"
                    />
                  ) : (
                    <div className="px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium">
                      {user?.full_name || "-"}
                    </div>
                  )}
                </div>

                <div className="group">
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Username
                  </label>
                  {profileEditMode ? (
                    <input
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900"
                      value={profileUsername}
                      onChange={(e) => setProfileUsername(e.target.value)}
                      disabled={profileSubmitting}
                      placeholder="Masukkan username"
                    />
                  ) : (
                    <div className="px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium">
                      @{user?.username}
                    </div>
                  )}
                </div>

                <div className="group">
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Nomor WhatsApp
                  </label>
                  {profileEditMode ? (
                    <input
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900 placeholder-gray-400"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      disabled={profileSubmitting}
                      placeholder="08123456789"
                    />
                  ) : (
                    <div className="px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium">
                      {user?.phone || "-"}
                    </div>
                  )}
                </div>

                <div className="group">
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Email
                  </label>
                  {profileEditMode ? (
                    <input
                      type="email"
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900 placeholder-gray-400"
                      value={profileEmail}
                      onChange={(e) => setProfileEmail(e.target.value)}
                      disabled={profileSubmitting}
                      placeholder="nama@example.com"
                    />
                  ) : (
                    <div className="px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium">
                      {user?.email || "-"}
                    </div>
                  )}
                </div>
              </div>

              {profileError && (
                <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm animate-fade-in">
                  {profileError}
                </div>
              )}

              {/* Action buttons */}
              <div className="mt-6 flex gap-3">
                {!profileEditMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileFullName(user?.full_name || "");
                      setProfileUsername(user?.username || "");
                      setProfilePhone(user?.phone || "");
                      setProfileEmail(user?.email || "");
                      setProfileEditMode(true);
                      setProfileError(null);
                    }}
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-[#1283e3] via-[#0f6bb8] to-[#1283e3] bg-[length:200%_100%] animate-gradient-shift text-white font-semibold rounded-xl hover:from-[#0f6bb8] hover:to-[#1283e3] transition-all duration-200 transform hover:scale-[1.02] shadow-lg cursor-pointer"
                  >
                    Edit Profil
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (profileSubmitting) return;
                        setProfileFullName(user?.full_name || "");
                        setProfileUsername(user?.username || "");
                        setProfilePhone(user?.phone || "");
                        setProfileEmail(user?.email || "");
                        setProfileEditMode(false);
                        setProfileError(null);
                      }}
                      className="flex-1 px-6 py-3 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-all duration-200 cursor-pointer"
                      disabled={profileSubmitting}
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 px-6 py-3 bg-gradient-to-r from-[#1283e3] via-[#0f6bb8] to-[#1283e3] bg-[length:200%_100%] animate-gradient-shift text-white font-semibold rounded-xl hover:from-[#0f6bb8] hover:to-[#1283e3] transition-all duration-200 transform hover:scale-[1.02] shadow-lg disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none cursor-pointer"
                      disabled={profileSubmitting}
                    >
                      {profileSubmitting ? (
                        <span className="flex items-center justify-center gap-2">
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Menyimpan...
                        </span>
                      ) : (
                        "Simpan"
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>
    </>
  );
}