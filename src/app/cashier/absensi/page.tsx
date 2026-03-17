"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useCashierState } from "../StateContext";

type OutletInfo = {
  id: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  gps_tolerance_meters: number;
  schedule_in: string | null;
  schedule_out: string | null;
} | null;

type GeoPoint = { lat: number; lng: number } | null;

function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  if (!a || !b) return Number.POSITIVE_INFINITY;
  const R = 6371000; // meters
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return R * c;
}

// Build simple OpenStreetMap embed url around a center point
function buildOsmEmbed(lat: number, lon: number, deltaDeg = 0.01): string {
  const minLon = lon - deltaDeg;
  const minLat = lat - deltaDeg;
  const maxLon = lon + deltaDeg;
  const maxLat = lat + deltaDeg;
  const params = new URLSearchParams({
    bbox: `${minLon},${minLat},${maxLon},${maxLat}`,
    layer: "mapnik",
    marker: `${lat},${lon}`,
  });
  return `https://www.openstreetmap.org/export/embed.html?${params.toString()}`;
}

export default function AbsensiPage() {
  const { setAttendanceChangedTick, sidebarOpen } = useCashierState();

  const [showAbsensiInfo, setShowAbsensiInfo] = useState(true);

  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const t = setInterval(() => {
      // Gunakan waktu Jakarta (WIB/UTC+7)
      const currentTime = new Date();
      const jakartaTime = new Date(currentTime.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
      setNow(jakartaTime);
    }, 1000);
    return () => clearInterval(t);
  }, []);
  const [isClient, setIsClient] = useState(false);
  useEffect(() => {
    setIsClient(true);
  }, []);

  const [showConfirmOut, setShowConfirmOut] = useState(false);
  const [note, setNote] = useState("");
  const [checkInNote, setCheckInNote] = useState("");
  const [showUpdateNoteConfirm, setShowUpdateNoteConfirm] = useState(false);
  const [records, setRecords] = useState<any[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutStatus, setCheckoutStatus] = useState<
    "idle" | "loading" | "success" | "error" | "retry"
  >("idle");

  const [activeTab, setActiveTab] = useState<string>("absen");
  const [hasNewHistory, setHasNewHistory] = useState(false);
  const [appAlert, setAppAlert] = useState<{ title: string; message: string } | null>(null);
  const [lastActionType, setLastActionType] = useState<"checkin" | "checkout" | null>(null);

  // Dokumentasi (preview foto check-in & check-out)
  const [showDocModal, setShowDocModal] = useState(false);
  const [docCheckInPhoto, setDocCheckInPhoto] = useState<string | null>(null);
  const [docCheckOutPhoto, setDocCheckOutPhoto] = useState<string | null>(null);

  // Outlet info for the logged-in user
  const [outlet, setOutlet] = useState<OutletInfo>(null);
  const [loadingOutlet, setLoadingOutlet] = useState(true); // true = loading saat init, hindari race condition
  const [outletError, setOutletError] = useState<string | null>(null);

  // Current location
  const [currentLocation, setCurrentLocation] = useState<GeoPoint>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [currentDistance, setCurrentDistance] = useState<number | null>(null);
  const [lastLocationTimeout, setLastLocationTimeout] = useState(false);

  // Guard refs to prevent duplicate fetches in React StrictMode
  const outletFetchedRef = useRef(false);
  const recordsFetchedRef = useRef(false);

  // Deteksi viewport untuk membedakan binding videoRef antara desktop dan mobile
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const check = () => {
      setIsMobileViewport(window.innerWidth < 640);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Kamera / Foto
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [isOpeningCamera, setIsOpeningCamera] = useState(false);
  const [isStoppingCamera, setIsStoppingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [mobileCameraView, setMobileCameraView] = useState<"camera" | "result">("camera");
  const [isMobileCapturing, setIsMobileCapturing] = useState(false);

  // Pastikan kamera dimatikan ketika halaman ini di-unmount (pindah halaman / logout)
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Penyesuaian tampilan kamera ketika berpindah antara mobile <-> desktop
  useEffect(() => {
    // Jika berpindah ke mobile dan saat ini ada foto + kamera masih menyala,
    // maka matikan kamera dan langsung tampilkan tampilan Hasil Foto.
    if (isMobileViewport && capturedPhoto && cameraStream) {
      stopCamera();
      setMobileCameraView("result");
      setIsMobileCapturing(false);
    }
    // Saat berpindah kembali ke desktop, biarkan apa adanya (grid desktop menangani sendiri).
  }, [isMobileViewport]);

  // Pastikan stream selalu terhubung ke elemen video
  // (termasuk saat berpindah antara mobile <-> desktop, di mana elemen <video> berubah)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (cameraStream) {
      (video as any).srcObject = cameraStream;
      const playPromise = (video as HTMLVideoElement).play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.catch(() => {
          // Ignored: autoplay might be blocked, user must interact
        });
      }
    } else {
      (video as any).srcObject = null;
    }
  }, [cameraStream, isMobileViewport]);

  useEffect(() => {
    if (outletFetchedRef.current) return;
    outletFetchedRef.current = true;

    const fetchOutlet = async () => {
      setLoadingOutlet(true);
      setOutletError(null);
      try {
        const res = await fetch("/api/outlet/current", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Gagal memuat data outlet");
        }
        const d = json.data;
        setOutlet({
          id: d.id,
          name: d.name,
          address: d.address || null,
          latitude: d.latitude,
          longitude: d.longitude,
          gps_tolerance_meters: Number(d.gps_tolerance_meters ?? 50),
          schedule_in: d.schedule_in ?? null,
          schedule_out: d.schedule_out ?? null,
        });
      } catch (e: any) {
        setOutletError(String(e?.message || e));
        setOutlet(null);
      } finally {
        setLoadingOutlet(false);
      }
    };
    fetchOutlet();
  }, []);

  // Reusable function to fetch attendance records from API
  const fetchAttendanceRecords = async () => {
    setLoadingRecords(true);
    try {
      const res = await fetch("/api/cashier-absence", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.success) {
        setRecords(json.data || []);
      }
    } catch (e) {
      console.error("Error fetching records:", e);
    } finally {
      setLoadingRecords(false);
    }
  };

  // Initial fetch for attendance records (guarded to avoid double fetch in StrictMode)
  useEffect(() => {
    if (recordsFetchedRef.current) return;
    recordsFetchedRef.current = true;
    fetchAttendanceRecords();
  }, []);

  const requestCurrentLocation = () => {
    setLocationError(null);
    setLastLocationTimeout(false);
    if (!("geolocation" in navigator)) {
      setLocationError("Perangkat tidak mendukung geolokasi.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setCurrentLocation(coords);
        setLocating(false);
        setLastLocationTimeout(false);
      },
      (err) => {
        setLocating(false);
        // Jika gagal, kosongkan lokasi & jarak agar UI tidak menampilkan data lama
        setCurrentLocation(null);
        setCurrentDistance(null);

        let msg = "";
        if (err && typeof err.code === "number") {
          switch (err.code) {
            case err.PERMISSION_DENIED:
              msg =
                "Akses lokasi ditolak. Buka pengaturan browser dan izinkan akses lokasi untuk aplikasi ini, lalu coba lagi.";
              setLastLocationTimeout(false);
              break;
            case err.POSITION_UNAVAILABLE:
              msg =
                "Lokasi tidak tersedia. Pastikan GPS/Location di perangkat aktif dan sinyal kuat, lalu coba lagi.";
              setLastLocationTimeout(false);
              break;
            case err.TIMEOUT:
              msg =
                "Gagal mendapatkan lokasi karena waktu permintaan habis. Coba lagi di area dengan sinyal yang lebih baik.";
              setLastLocationTimeout(true);
              break;
            default:
              msg =
                err.message ||
                "Gagal mendapatkan lokasi. Izinkan akses GPS dan coba lagi.";
              setLastLocationTimeout(false);
          }
        } else {
          msg =
            err?.message ||
            "Gagal mendapatkan lokasi. Izinkan akses GPS dan coba lagi.";
          setLastLocationTimeout(false);
        }

        setLocationError(msg);
      },
      { enableHighAccuracy: true, timeout: 60000, maximumAge: 5000 }
    );
  };

  const openCamera = async () => {
    if (cameraStream) return;
    setCameraError(null);
    setIsOpeningCamera(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError("Perangkat tidak mendukung kamera di browser ini.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (e: any) {
      setCameraError(e?.message || "Gagal membuka kamera. Izinkan akses kamera.");
    } finally {
      setIsOpeningCamera(false);
    }
  };

  const stopCamera = () => {
    // Hentikan semua track kamera jika masih aktif
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
    }

    // Putuskan binding stream ke elemen video untuk menghindari layar hitam
    const video = videoRef.current;
    if (video && (video as any).srcObject) {
      (video as any).srcObject = null;
    }

    // Reset state stream kamera
    setCameraStream(null);
  };

  const handleCapturePhoto = () => {
    setCameraError(null);
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) {
      setCameraError("Kamera belum siap.");
      return;
    }
    if (!video.videoWidth || !video.videoHeight) {
      setCameraError("Tunggu sebentar sampai tampilan kamera muncul, lalu coba lagi.");
      return;
    }
    const width = video.videoWidth;
    const height = video.videoHeight;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCameraError("Gagal memproses gambar.");
      return;
    }
    ctx.drawImage(video, 0, 0, width, height);

    const ts = new Date();
    // Konversi ke waktu Jakarta untuk timestamp foto
    const jakartaTime = new Date(ts.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
    const tsText = jakartaTime.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
    const boxHeight = 32;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, height - boxHeight, width, boxHeight);
    ctx.fillStyle = "#ffffff";
    ctx.font = "14px sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(tsText, 12, height - boxHeight / 2);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

    // Setelah foto diambil, selalu beri delay 2 detik untuk menunjukkan status
    // "Mengambil Gambar...". Foto baru terlihat setelah delay selesai.
    if (typeof window !== "undefined") {
      setIsMobileCapturing(true);
      const isMobile = window.innerWidth < 640;

      setTimeout(() => {
        if (isMobile) {
          // Mobile: pindah ke tampilan Hasil Foto dan matikan kamera
          setMobileCameraView("result");
          setIsStoppingCamera(true);
          try {
            stopCamera();
          } finally {
            setIsStoppingCamera(false);
          }
        }

        // Setelah delay, baru tampilkan foto dan hilangkan status loading
        setCapturedPhoto(dataUrl);
        setIsMobileCapturing(false);
      }, 2000);
    } else {
      // Fallback lingkungan non-window: langsung set foto tanpa delay
      setCapturedPhoto(dataUrl);
    }
  };

  // Handler toggle kamera, dengan perilaku khusus di mobile ketika sedang melihat hasil foto
  const handleToggleCamera = () => {
    if (isBusy || isOpeningCamera || isStoppingCamera) return;

    const isMobile = typeof window !== "undefined" && window.innerWidth < 640;

    // Di mobile, jika sedang melihat hasil foto, tombol berfungsi untuk
    // mengaktifkan kembali kamera dan mengosongkan hasil foto.
    if (isMobile && mobileCameraView === "result") {
      setCapturedPhoto(null);
      setMobileCameraView("camera");
      openCamera();
      return;
    }

    if (cameraStream) {
      setIsStoppingCamera(true);
      try {
        stopCamera();
      } finally {
        setIsStoppingCamera(false);
      }
    } else {
      openCamera();
    }
  };

  // Reset UI (kamera, foto, lokasi, dan catatan jika checkout) setelah absensi sukses
  const resetUiAfterSubmit = (type: "checkin" | "checkout") => {
    // Matikan kamera dan kosongkan hasil foto
    stopCamera();
    setCapturedPhoto(null);
    setCameraError(null);

    // Reset lokasi dan jarak
    setCurrentLocation(null);
    setCurrentDistance(null);
    setLocationError(null);

    // Setelah checkout, kosongkan juga catatan untuk sesi berikutnya
    if (type === "checkout") {
      setNote("");
      setCheckInNote("");
    }
  };

  // Helper: get start of current attendance day window berdasarkan schedule_in outlet.
  // Jika jadwal tidak tersedia, fallback ke awal hari (00:00).
  const getAttendanceWindowStart = (now: Date): Date => {
    const d = new Date(now);

    if (outlet?.schedule_in && outlet.schedule_out) {
      const [inH, inM] = outlet.schedule_in
        .split(":")
        .map((x) => Number(x) || 0);
      const [outH, outM] = outlet.schedule_out
        .split(":")
        .map((x) => Number(x) || 0);
      const inMinutes = inH * 60 + inM;
      const outMinutes = outH * 60 + outM;
      const isCrossMidnight = outMinutes <= inMinutes;

      const nowMinutes = now.getHours() * 60 + now.getMinutes();

      // Jika jadwal melewati tengah malam dan sekarang masih sebelum schedule_in,
      // maka window hari absensi dimulai dari schedule_in di hari sebelumnya.
      if (isCrossMidnight && nowMinutes < inMinutes) {
        d.setDate(d.getDate() - 1);
      }

      const [h, m, s] = outlet.schedule_in.split(":");
      d.setHours(Number(h) || 0, Number(m) || 0, Number(s) || 0, 0);

      // Mundurkan window absensi 2 jam untuk mengakomodir check-in awal
      d.setMinutes(d.getMinutes() - 120);

      return d;
    }

    if (outlet?.schedule_in) {
      const [h, m, s] = outlet.schedule_in.split(":");
      d.setHours(Number(h) || 0, Number(m) || 0, Number(s) || 0, 0);

      // Mundurkan window absensi 2 jam untuk mengakomodir check-in awal
      d.setMinutes(d.getMinutes() - 120);

      return d;
    }

    d.setHours(0, 0, 0, 0);
    d.setHours(0, 0, 0, 0);
    return d;
  };

  const getJakartaDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return null;

    // Jika string sudah memiliki timezone (Z atau +HH:MM), parse apa adanya.
    // Jika tidak, anggap string dari DB adalah WIB (UTC+7) dan tambahkan offset +07:00
    // agar menjadi timestamp yang benar tanpa penambahan jam manual.
    if (dateStr.endsWith("Z") || dateStr.includes("+")) {
      const d = new Date(dateStr);
      return Number.isNaN(d.getTime()) ? null : d;
    }

    // Umum dari Postgres: "YYYY-MM-DD HH:MM:SS" (tanpa timezone)
    const normalized = dateStr.includes(" ")
      ? dateStr.replace(" ", "T")
      : dateStr;
    const d = new Date(`${normalized}+07:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  // Get today's attendance record berdasarkan window hari absensi per user & outlet
  // PENTING: outlet harus ada di deps agar windowStart dihitung ulang
  // ketika data outlet selesai di-fetch (bukan pakai fallback midnight yang salah)
  const today = useMemo(() => {
    // Selama outlet belum selesai loading, jangan hitung apa-apa
    // untuk menghindari false-positive "belum absen"
    if (loadingOutlet) return null;
    const now = new Date();
    const windowStart = getAttendanceWindowStart(now).getTime();

    // Prefer an open record (no check_out_time) within the window
    const open = records.find((r) => {
      if (!r.check_in_time) return false;
      const d = getJakartaDate(r.check_in_time);
      if (!d) return false;
      const checkInTime = d.getTime();
      return checkInTime >= windowStart && !r.check_out_time;
    });
    if (open) return open;

    const candidates = records.filter((r) => {
      if (!r.check_in_time) return false;
      const d = getJakartaDate(r.check_in_time);
      if (!d) return false;
      const checkInTime = d.getTime();
      return checkInTime >= windowStart;
    });
    if (candidates.length === 0) return null;

    // Records already ordered DESC by created_at from API, so first is latest
    return candidates[0] || null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records, outlet, loadingOutlet]);

  // Set check-in note from today's record
  useEffect(() => {
    if (today && today.note && !checkInNote) {
      setCheckInNote(today.note);
      setNote(today.note);
    }
  }, [today]);

  const hasCheckedIn = !!today?.check_in_time;
  const hasCheckedOut = !!today?.check_out_time;

  // No need for saveRecords anymore - data comes from API

  // Recompute distance when either outlet or current location changes
  useEffect(() => {
    if (
      outlet &&
      outlet.latitude != null &&
      outlet.longitude != null &&
      currentLocation
    ) {
      const outletPoint: GeoPoint = {
        lat: Number(outlet.latitude),
        lng: Number(outlet.longitude),
      };
      const d = haversineMeters(currentLocation, outletPoint);
      setCurrentDistance(Math.round(d));
    } else {
      setCurrentDistance(null);
    }
  }, [outlet, currentLocation]);

  const isWithinRadius = (): { ok: boolean; reason?: string } => {
    if (!outlet) return { ok: false, reason: "Data outlet belum tersedia." };
    if (outlet.latitude == null || outlet.longitude == null) {
      return { ok: false, reason: "Koordinat outlet belum disetel." };
    }
    if (!currentLocation) {
      return {
        ok: false,
        reason: "Klik 'Lokasi Saat Ini' untuk mengaktifkan GPS.",
      };
    }
    const outletPoint: GeoPoint = {
      lat: Number(outlet.latitude),
      lng: Number(outlet.longitude),
    };
    const d = haversineMeters(currentLocation, outletPoint);
    const maxMeters = Number(outlet.gps_tolerance_meters ?? 10);
    return {
      ok: d <= maxMeters,
      reason:
        d <= maxMeters
          ? undefined
          : "Jarak Anda Terlalu Jauh dari lokasi Outlet Anda untuk Absen!",
    };
  };

  const handleClickAttendance = async () => {
    if (submitting) return; // cegah double-click cepat

    if (!outlet || !outlet.schedule_in || !outlet.schedule_out) {
      setAppAlert({
        title: "Peringatan Jadwal",
        message: "Jadwal absensi outlet belum disetel. Hubungi admin untuk mengatur jadwal terlebih dahulu."
      });
      return;
    }

    // Hitung window berdasarkan jadwal outlet: schedule_in → sebelum schedule_in berikutnya,
    // dengan dukungan jadwal yang menyeberang tengah malam (mis. 16:00 s/d 01:00).
    const parseScheduleTime = (base: Date, t: string) => {
      const [h, m, s] = t.split(":");
      const d = new Date(base);
      d.setHours(Number(h) || 0, Number(m) || 0, Number(s) || 0, 0);
      return d;
    };

    // Tentukan apakah jadwal melewati tengah malam
    const [inH, inM] = outlet.schedule_in.split(":").map((x) => Number(x) || 0);
    const [outH, outM] = outlet.schedule_out.split(":").map((x) => Number(x) || 0);
    const inMinutes = inH * 60 + inM;
    const outMinutes = outH * 60 + outM;
    const isCrossMidnight = outMinutes <= inMinutes;

    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    // Untuk semua jadwal:
    // - Jika sekarang masih sebelum jam schedule_in
    //   Cek apakah selisihnya masih masuk dalam "early checkin buffer" (2 jam)
    //   Jika ya, berarti ini adalah shift HARI INI (masuk lebih awal).
    //   Jika tidak (selisih > 2 jam), berarti masih dianggap shift KEMARIN.

    const EARLY_CHECKIN_BUFFER_MINUTES = 120;

    // hitung difference dalam menit (0..1440 scaling isn't circular, but simple subtraction works if same day)
    // Case 1: 07:00 vs 08:00. Diff 60. < 120. Today.
    // Case 2: 05:00 vs 08:00. Diff 180. > 120. Yesterday.
    // Case Cross-Midnight handled by isCrossMidnight checks later? No, this sets base date.

    let baseDateForSchedule = new Date(now);
    let diffMinutes = inMinutes - nowMinutes;
    // Jika diff negatif (misal now 23:00, in 08:00), maka now > in. Block ini (now < in) tidak jalan.

    if (nowMinutes < inMinutes) {
      if (diffMinutes > EARLY_CHECKIN_BUFFER_MINUTES) {
        // Terlalu pagi untuk dianngap hari ini -> mundurkan ke kemarin
        baseDateForSchedule.setDate(baseDateForSchedule.getDate() - 1);
      }
      // Else: biarkan baseDate hari ini (Early Checkin)
    }

    const scheduleInRef = parseScheduleTime(baseDateForSchedule, outlet.schedule_in);
    const scheduleOutRefRaw = parseScheduleTime(
      baseDateForSchedule,
      outlet.schedule_out
    );
    const scheduleOutRef = new Date(scheduleOutRefRaw);

    // Jika jadwal melewati tengah malam, schedule_out berada di hari berikutnya
    if (isCrossMidnight) {
      scheduleOutRef.setDate(scheduleOutRef.getDate() + 1);
    }
    const nextScheduleIn = new Date(scheduleInRef);
    nextScheduleIn.setDate(nextScheduleIn.getDate() + 1);

    // Batas terakhir untuk membuat check-in baru: 1 jam sebelum jadwal masuk berikutnya (S2)
    const lastCheckinTime = new Date(
      nextScheduleIn.getTime() - 60 * 60 * 1000
    );

    // Allow check-in within buffer
    const EARLY_CHECKIN_MINUTES = 120; // 2 jam sebelum jadwal
    const earliestCheckinTime = new Date(scheduleInRef.getTime() - EARLY_CHECKIN_MINUTES * 60000);

    // Validasi window absensi untuk check-in / check-out
    if (!hasCheckedIn) {
      // Check-in hanya boleh dari earliestCheckinTime sampai sebelum lastCheckinTime
      if (now < earliestCheckinTime) {
        setAppAlert({
          title: "Belum Waktunya Absen",
          message: `Belum waktunya check-in. Check-in baru bisa dilakukan mulai 2 jam sebelum jadwal masuk (${outlet.schedule_in?.slice(0, 5)}).`
        });
        return;
      }
      if (now >= lastCheckinTime) {
        setAppAlert({
          title: "Batas Waktu Habis",
          message: "Waktu check-in untuk hari ini sudah berakhir. Check-in hanya dapat dilakukan sampai 1 jam sebelum jadwal masuk berikutnya."
        });
        return;
      }
    } else if (hasCheckedIn && !hasCheckedOut) {
      // Checkout boleh dilakukan kapan saja setelah check-in.
      // Jika checkout dilakukan sebelum jam schedule_out, maka wajib isi alasan (catatan).
      const scheduledOutOffsetMinutes =
        (outMinutes - inMinutes + 1440) % 1440;
      const nowOffsetMinutes = (nowMinutes - inMinutes + 1440) % 1440;
      const isEarlyCheckout = nowOffsetMinutes < scheduledOutOffsetMinutes;
      const checkoutNote = (note || "").trim();
      if (isEarlyCheckout && (!checkoutNote || checkoutNote === "-")) {
        setAppAlert({
          title: "Check Out Lebih Awal",
          message: `Anda checkout sebelum jam ${outlet.schedule_out?.slice(0, 5)}. Alasan wajib diisi di Catatan.`
        });
        return;
      }
    }

    // Validate location radius first
    const { ok, reason } = isWithinRadius();
    if (!ok) {
      setAppAlert({
        title: "Peringatan Lokasi",
        message: reason || "Tidak dapat melakukan absensi karena lokasi tidak valid."
      });
      return;
    }

    if (!capturedPhoto) {
      setAppAlert({
        title: "Peringatan Foto",
        message: "Ambil foto terlebih dahulu sebelum melakukan absensi."
      });
      return;
    }

    if (!hasCheckedIn) {
      // Check In - send to API
      try {
        setSubmitting(true);
        setCheckoutStatus("loading");
        const res = await fetch("/api/cashier-absence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "checkin",
            latitude: currentLocation?.lat || null,
            longitude: currentLocation?.lng || null,
            status: "hadir",
            note: checkInNote || "-",
            photoDataUrl: capturedPhoto || null,
            timestamp: new Date().toISOString(), // Send absolute client time (ISO/UTC)
          }),
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          setAppAlert({
            title: "Check-in Gagal",
            message: json.message || "Gagal melakukan check-in"
          });
          setCheckoutStatus("error");
          setTimeout(() => setCheckoutStatus("retry"), 4000);
          return;
        }
        // Save check-in note for potential update
        if (checkInNote) {
          setCheckInNote(checkInNote);
        }
        // Refresh records from API
        await fetchAttendanceRecords();
        setHasNewHistory(true);
        setAppAlert({
          title: "Berhasil",
          message: "Check-in berhasil disimpan di sistem!"
        });
        setCheckoutStatus("success");
        // Reset kamera, foto, dan lokasi setelah check-in berhasil
        resetUiAfterSubmit("checkin");
        // Sinyalkan ke sidebar bahwa status absensi berubah
        setAttendanceChangedTick(Date.now());
      } catch (e: any) {
        setAppAlert({
          title: "Check-in Gagal",
          message: "Gagal melakukan check-in: " + (e?.message || e)
        });
        setCheckoutStatus("error");
        setTimeout(() => setCheckoutStatus("retry"), 4000);
      } finally {
        setSubmitting(false);
        setTimeout(() => setCheckoutStatus("idle"), 1500);
      }
      return;
    }
    if (hasCheckedIn && !hasCheckedOut) {
      const scheduledOutOffsetMinutes =
        (outMinutes - inMinutes + 1440) % 1440;
      const nowOffsetMinutes = (nowMinutes - inMinutes + 1440) % 1440;
      const isEarlyCheckout = nowOffsetMinutes < scheduledOutOffsetMinutes;
      const checkoutNote = (note || "").trim();

      if (isEarlyCheckout && (!checkoutNote || checkoutNote === "-")) {
        setAppAlert({
          title: "Check Out Lebih Awal",
          message: `Anda checkout sebelum jam ${outlet.schedule_out?.slice(0, 5)}. Alasan wajib diisi di Catatan.`
        });
        return;
      }

      // If note was set during check-in, only show confirmation to update when user actually types a new checkout note.
      if (checkInNote && checkoutNote && checkoutNote !== checkInNote) {
        setShowUpdateNoteConfirm(true);
      } else {
        setShowConfirmOut(true);
      }
      return;
    }
  };

  const confirmCheckout = async (ok: boolean) => {
    if (!ok) {
      setShowConfirmOut(false);
      setShowUpdateNoteConfirm(false);
      setCheckoutStatus("idle");
      return;
    }
    if (submitting || checkoutStatus === "loading" || checkoutStatus === "success")
      return;
    try {
      setSubmitting(true);
      setCheckoutStatus("loading");
      setLastActionType("checkout");
      const res = await fetch("/api/cashier-absence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "checkout",
          latitude: currentLocation?.lat || null,
          longitude: currentLocation?.lng || null,
          note: (note || "").trim() || null,
          photoDataUrl: capturedPhoto || null,
          timestamp: new Date().toISOString(), // Send absolute client time (ISO/UTC)
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setAppAlert({
          title: "Check-out Gagal",
          message: json.message || "Gagal melakukan check-out"
        });
        setCheckoutStatus("error");
        // Setelah beberapa detik, ubah menjadi mode coba lagi
        setTimeout(() => {
          setCheckoutStatus("retry");
        }, 4000);
        return;
      }
      // Refresh records from API
      await fetchAttendanceRecords();
      setAppAlert({
        title: "Berhasil",
        message: "Check-out berhasil disimpan di sistem!"
      });
      setCheckoutStatus("success");
      setShowConfirmOut(false);
      setShowUpdateNoteConfirm(false);
      setAttendanceChangedTick(Date.now());
    } finally {
      setSubmitting(false);
      setTimeout(() => setCheckoutStatus("idle"), 1500);
    }
  };



  const formatTime = (v?: string | null) => {
    if (!v) return "-";

    // Tampilkan sesuai yang tersimpan di DB tanpa konversi timezone.
    // Support format umum:
    // - "YYYY-MM-DD HH:MM:SS"
    // - ISO: "YYYY-MM-DDTHH:MM:SSZ" / "YYYY-MM-DDTHH:MM:SS+07:00"
    const timePart = v.includes("T")
      ? v.split("T")[1]
      : v.includes(" ")
        ? v.split(" ")[1]
        : "";
    if (!timePart) return "-";

    const clean = timePart.replace("Z", "").split("+")[0];
    const hhmmss = clean.slice(0, 8);
    if (hhmmss.length < 5) return "-";
    return hhmmss.replace(/:/g, ".");
  };

  const formatDate = (v?: string | null) => {
    if (!v) return "-";

    // Tampilkan sesuai yang tersimpan di DB tanpa konversi timezone.
    const datePart = v.includes("T")
      ? v.split("T")[0]
      : v.includes(" ")
        ? v.split(" ")[0]
        : v;
    const parts = datePart.split("-");
    if (parts.length !== 3) return "-";

    const yyyy = parts[0];
    const mm = String(Number(parts[1] || 0));
    const dd = String(Number(parts[2] || 0));
    if (!yyyy || mm === "0" || dd === "0") return "-";
    return `${dd}/${mm}/${yyyy}`;
  };

  // Format waktu jadwal (TIME dari DB) menjadi HH:MM
  const formatScheduleTime = (t?: string | null) => {
    if (!t) return "-";
    // biasanya format "HH:MM:SS" → ambil jam:menit
    return t.slice(0, 5);
  };

  // Status busy umum ketika API sedang jalan / data masih dimuat
  const isBusy = submitting || loadingOutlet || loadingRecords;
  const hasScannedLocation = !!currentLocation;

  // Hitung status window absensi berdasarkan jadwal outlet
  let isWithinAttendanceTime = false;
  let isAfterWindow = false;
  let scheduleInLabel: string | null = null;

  if (outlet?.schedule_in && outlet.schedule_out) {
    const parseScheduleTime = (base: Date, t: string) => {
      const [h, m, s] = t.split(":");
      const d = new Date(base);
      d.setHours(Number(h) || 0, Number(m) || 0, Number(s) || 0, 0);
      return d;
    };

    const scheduleInToday = parseScheduleTime(now, outlet.schedule_in);
    const scheduleOutTodayRaw = parseScheduleTime(now, outlet.schedule_out);
    const scheduleOutToday = new Date(scheduleOutTodayRaw);

    if (scheduleOutToday <= scheduleInToday) {
      scheduleOutToday.setDate(scheduleOutToday.getDate() + 1);
    }

    const windowEnd = new Date(
      scheduleOutToday.getTime() + 3 * 60 * 60 * 1000
    );

    scheduleInLabel = outlet.schedule_in.slice(0, 5);
    isWithinAttendanceTime = now >= scheduleInToday && now <= windowEnd;
    isAfterWindow = now > windowEnd;

    // Placeholder waktu checkout tidak dipakai lagi karena checkout boleh kapan saja setelah check-in.
  }

  const buttonDisabled =
    isBusy ||
    !currentLocation ||
    !capturedPhoto ||
    (hasCheckedIn && hasCheckedOut);
  let buttonLabel = !hasCheckedIn
    ? "Check In"
    : hasCheckedIn && !hasCheckedOut
      ? "Check Out"
      : "Selesai";

  const checkoutButtonLabel =
    checkoutStatus === "loading"
      ? "Mengirim..."
      : checkoutStatus === "success"
        ? "Berhasil"
        : checkoutStatus === "error"
          ? "Gagal!"
          : checkoutStatus === "retry"
            ? "Coba Lagi"
            : "Ya";

  return (
    <div className="min-h-screen bg-gray-100 overflow-x-hidden">
      <div className={`p-6 ${sidebarOpen ? 'min-w-[480px]' : 'min-w-[380px]'}`}>
        <div className="max-w-7xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="mb-4 sm:mb-6">
              {/* Baris 1: Absensi dan Jam sejajar */}
              <div className="flex flex-row items-center justify-between">
                <h1 className="text-lg sm:text-2xl font-bold text-gray-900">Absensi</h1>
                <div
                  className="text-lg sm:text-2xl font-bold text-gray-900"
                  suppressHydrationWarning
                >
                  {isClient && now.toLocaleTimeString("id-ID", {
                    timeZone: "Asia/Jakarta",
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                  })}
                </div>
              </div>

              {/* Baris 2: Kelola kehadiran Anda dan Tanggal sejajar */}
              <div className="flex flex-row items-center justify-between mt-1">
                <p className="text-sm sm:text-base text-gray-600">
                  Kelola kehadiran Anda
                </p>
                <div
                  className="text-sm sm:text-base text-gray-600"
                  suppressHydrationWarning
                >
                  {isClient && now.toLocaleDateString("id-ID", {
                    timeZone: "Asia/Jakarta",
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}
                </div>
              </div>


              {/* INFORMASI OUTLET - TEMPORARILY HIDDEN */}
              {/* {loadingOutlet ? (
                <div className={`w-full mt-1 border border-gray-200 rounded-md px-3 py-2 bg-gray-50 text-xs sm:text-sm text-gray-800 ${sidebarOpen ? "hidden lg:block" : "hidden sm:block"}`}>
                  Memuat...
                </div>
              ) : outlet ? (
                <div className={`w-full mt-1 border border-gray-200 rounded-md px-3 py-2 bg-gray-50 text-xs sm:text-sm text-gray-800 ${sidebarOpen ? "hidden lg:block" : "hidden sm:block"}`}>
                  <div className="font-semibold text-gray-900">
                    Outlet: <span className="font-medium">{outlet.name}</span>
                  </div>
                  <div className="mt-0.5">
                    <span className="font-semibold block">Alamat:</span>
                    <span className="font-normal block">
                      {outlet.address || "-"}
                    </span>
                  </div>
                  <div className="mt-0.5">
                    <span className="font-semibold">Jadwal:</span>{" "}
                    <span className="font-normal">
                      {formatScheduleTime(outlet.schedule_in)} - {" "}
                      {formatScheduleTime(outlet.schedule_out)}
                    </span>
                  </div>
                </div>
              ) : null} */}

              {/* {loadingOutlet ? (
                <div className={`w-full mt-1 px-2 py-2 bg-gray-50 ${sidebarOpen ? "text-sm sm:text-base" : "text-sm"} text-gray-800 ${sidebarOpen ? "lg:hidden" : "sm:hidden"}`}>
                  Memuat...
                </div>
              ) : outlet ? (
                <div className={`w-full mt-1 py-2 text-sm text-gray-800 ${sidebarOpen ? "lg:hidden" : "sm:hidden"}`}>
                  <div className={`font-semibold text-gray-900 ${sidebarOpen ? "text-sm sm:text-base" : "text-sm"}`}>
                    Outlet: <span className="font-normal">{outlet.name}</span>
                  </div>

                  <div className={`mt-0.5 ${sidebarOpen ? "text-sm sm:text-base" : "text-sm"} flex flex-row items-start justify-start gap-1`}>
                    <span className="font-semibold">Alamat:</span>
                    <span className="font-medium">
                      {outlet.address || "-"}
                    </span>
                  </div>

                  <div className={`mt-0.5 ${sidebarOpen ? "text-sm sm:text-base" : "text-sm"}`}>
                    <span className="font-semibold">Jadwal:</span>{" "}
                    <span className="font-medium">
                      {formatScheduleTime(outlet.schedule_in)} - {" "}
                      {formatScheduleTime(outlet.schedule_out)}
                    </span>
                  </div>
                </div>
              ) : null} */}

            </div>

            {/* Tabs Absen / Riwayat */}
            <div className="mb-4 sm:mb-6 border-b border-gray-200 flex gap-4">
              <button
                type="button"
                onClick={() => setActiveTab("absen")}
                className={`px-3 sm:px-4 py-1.5 text-sm sm:text-base font-semibold border-b-2 transition-colors ${activeTab === "absen"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
                  }`}
              >
                Absen
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("riwayat");
                  setHasNewHistory(false);
                }}
                className={`relative px-3 sm:px-4 py-1.5 text-sm sm:text-base font-semibold border-b-2 transition-colors ${activeTab === "riwayat"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
                  }`}
              >
                Riwayat
                {hasNewHistory && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
                )}
              </button>
            </div>

            {/* TAB ABSEN */}
            {activeTab === "absen" && (
              <>
                {showAbsensiInfo && (
                  <div className="fixed inset-0 bg-black/50 z-[90] flex items-center justify-center p-4">
                    <div className="bg-white rounded-lg w-full max-w-lg overflow-hidden shadow-xl">
                      <div className="px-4 sm:px-5 py-4 border-b border-gray-200 flex items-start justify-between gap-3">
                        <div>
                          <div className="text-base sm:text-lg font-semibold text-gray-900">
                            Informasi Absensi
                          </div>
                          <div className="text-xs sm:text-sm text-gray-600">
                            Harap baca sebelum melakukan absensi
                          </div>
                        </div>
                        <button
                          type="button"
                          className="shrink-0 rounded-md px-2 py-1 text-sm font-bold text-gray-500 hover:text-gray-800 hover:bg-gray-100"
                          onClick={() => setShowAbsensiInfo(false)}
                          aria-label="Tutup informasi"
                        >
                          X
                        </button>
                      </div>

                      <div className="px-4 sm:px-5 py-4 space-y-3">
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 sm:px-4 sm:py-3 text-amber-900">
                          <div className="text-sm sm:text-base font-semibold">Absen masuk</div>
                          <div className="text-xs sm:text-sm font-medium">
                            Absen masuk dimulai jam {formatScheduleTime(outlet?.schedule_in)}
                          </div>
                        </div>
                        <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 sm:px-4 sm:py-3 text-blue-900">
                          <div className="text-sm sm:text-base font-semibold">Absen keluar</div>
                          <div className="text-xs sm:text-sm font-medium">
                            Bisa dilakukan kapan saja selama kamu sudah absen masuk disesi pekerjaan itu, jika keluar sebelum waktunya maka anda wajib menuliskan alasan Jujur di catatannya. <span className="font-bold">Setelah Absen Keluar Tidak Bisa Melakukan Transaksi POS</span>
                          </div>
                        </div>
                      </div>

                      <div className="px-4 sm:px-5 py-4 border-t border-gray-200">
                        <button
                          type="button"
                          className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                          onClick={() => setShowAbsensiInfo(false)}
                        >
                          Mengerti
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 overflow-x-hidden">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 sm:p-6 md:col-span-2 lg:col-span-3 w-full">
                    {/* Header / Judul */}
                    <div className="flex items-center mb-4 sm:mb-6">
                      <div className="w-10 sm:w-12 h-10 sm:h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                        <svg
                          className="w-5 sm:w-6 h-5 sm:h-6 text-blue-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                      </div>
                      <div className="ml-4">
                        <h3 className="text-md sm:text-lg font-semibold text-gray-900">
                          Check In/Check Out
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-600">Laporkan Kehadiran Anda</p>
                      </div>
                    </div>

                    {/* Kamera & Hasil Foto */}
                    {/* Tablet & Desktop: dua kolom kamera + hasil samping-sampingan */}
                    <div className="mt-3 sm:mt-6 hidden sm:grid sm:grid-cols-2 gap-4 mb-4 border-t pt-4 border-gray-400">
                      {/* Kamera */}
                      <div className="flex flex-col">
                        <div className="text-sm sm:text-base font-semibold text-gray-800 mb-1">
                          Foto Kamera
                        </div>
                        <div className="border border-gray-300 bg-black rounded-lg overflow-hidden flex items-center justify-center min-h-[180px] sm:min-h-[220px]">
                          {cameraStream ? (
                            <video
                              ref={isMobileViewport ? null : videoRef}
                              className="w-full h-full object-contain"
                              autoPlay
                              playsInline
                              muted
                            />
                          ) : (
                            <div className="text-xs sm:text-sm text-gray-200 px-3 text-center">
                              Aktifkan kamera lalu klik "Ambil Foto".
                            </div>
                          )}
                        </div>
                        <div
                          className="mt-1 text-[11px] sm:text-xs text-gray-600 font-semibold"
                          suppressHydrationWarning
                        >
                          Timestamp: {isClient ? now.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) : ""}
                        </div>
                      </div>

                      {/* Hasil */}
                      <div className="flex flex-col">
                        <div className="text-sm sm:text-base font-semibold text-gray-800 mb-1">
                          Hasil Foto
                        </div>
                        <div className="relative border border-gray-300 bg-gray-50 rounded-lg overflow-hidden flex items-center justify-center min-h-[180px] sm:min-h-[220px]">
                          {capturedPhoto ? (
                            <img
                              src={capturedPhoto}
                              alt="Hasil Foto Absensi"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <div className="text-xs sm:text-sm text-gray-500 px-3 text-center">
                              Belum ada foto. Ambil foto terlebih dahulu.
                            </div>
                          )}

                          {/* Overlay loading saat delay 2 detik setelah tangkap gambar (desktop) */}
                          {isMobileCapturing && (
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                              <div className="bg-white/90 rounded-md px-3 py-1 text-xs sm:text-sm font-semibold text-gray-800 shadow">
                                Mengambil Gambar...
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Mobile: tampilkan satu panel saja (kamera atau hasil) */}
                    <div className="mt-3 sm:hidden mb-4 border-t pt-4 border-gray-400">
                      {mobileCameraView === "camera" ? (
                        <div className="flex flex-col">
                          <div className="text-sm font-semibold text-gray-800 mb-1">
                            Foto Kamera
                          </div>
                          <div className="border border-gray-300 bg-black rounded-lg overflow-hidden flex items-center justify-center min-h-[180px]">
                            {cameraStream ? (
                              <video
                                ref={isMobileViewport ? videoRef : null}
                                className="w-full h-full object-contain"
                                autoPlay
                                playsInline
                                muted
                              />
                            ) : (
                              <div className="text-xs text-gray-200 px-3 text-center">
                                Aktifkan kamera lalu klik "Ambil Foto".
                              </div>
                            )}
                          </div>
                          <div
                            className="mt-1 text-[11px] text-gray-600 font-semibold"
                            suppressHydrationWarning
                          >
                            Timestamp: {isClient ? now.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) : ""}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col">
                          <div className="text-xs sm:text-sm font-semibold text-gray-800 mb-1">
                            Hasil Foto
                          </div>
                          <div className="border border-gray-300 bg-gray-50 rounded-lg overflow-hidden flex items-center justify-center min-h-[180px]">
                            {capturedPhoto ? (
                              <img
                                src={capturedPhoto}
                                alt="Hasil Foto Absensi"
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <div className="text-xs text-gray-500 px-3 text-center">
                                Belum ada foto. Ambil foto terlebih dahulu.
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 mb-4 border-b pb-4 border-gray-400">
                      {/* Tombol toggle Aktifkan/Matikan Kamera */}
                      <button
                        type="button"
                        onClick={isBusy ? undefined : handleToggleCamera}
                        className={`flex-1 py-1 sm:py-2 ${sidebarOpen ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'} px-4 rounded-lg font-semibold transition-colors ${isBusy || isOpeningCamera || isStoppingCamera
                          ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                          : cameraStream
                            ? "bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                            : "bg-gray-800 hover:bg-gray-900 text-white cursor-pointer"
                          } h-10`}
                        disabled={isBusy || isOpeningCamera || isStoppingCamera}
                      >
                        {(() => {
                          if (isOpeningCamera) return (sidebarOpen ? "Membuka..." : "Membuka Kamera...");
                          if (isStoppingCamera) return (sidebarOpen ? "Nonaktifkan..." : "Nonaktifkan Kamera...");

                          const isMobile =
                            typeof window !== "undefined" && window.innerWidth < 640;
                          if (isMobile && mobileCameraView === "result") {
                            return (sidebarOpen ? "Aktifkan" : "Aktifkan Kamera");
                          }

                          return cameraStream ? (sidebarOpen ? "Nonaktifkan" : "Nonaktifkan Kamera") : (sidebarOpen ? "Aktifkan" : "Aktifkan Kamera");
                        })()}
                      </button>

                      {/* Tombol Tangkap Gambar (selalu tampil) */}
                      <div className="flex-1 flex flex-col">
                        <button
                          type="button"
                          onClick={
                            isBusy || !cameraStream ? undefined : handleCapturePhoto
                          }
                          className={`w-full py-1 sm:py-2 text-sm sm:text-base px-4 rounded-lg font-semibold transition-colors ${isBusy || !cameraStream
                            ? "bg-blue-200 text-white cursor-not-allowed"
                            : "bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
                            } h-7 sm:h-10`}
                          disabled={isBusy || !cameraStream}
                        >
                          {sidebarOpen
                            ? capturedPhoto
                              ? "Foto Lagi"
                              : "Foto"
                            : capturedPhoto
                              ? "Ambil Foto Lagi..."
                              : "Ambil Foto..."}
                        </button>

                        {/* Status mengambil gambar khusus mobile saat delay 2 detik */}
                        {isMobileCapturing && (
                          <p className="mt-1 text-[11px] sm:hidden text-gray-500">
                            Mengambil Gambar...
                          </p>
                        )}

                        {!cameraStream && (
                          <p className="mt-1 text-[11px] sm:text-xs text-gray-500">
                            Klik "Aktifkan Kamera" untuk dapat mengambil gambar.
                          </p>
                        )}
                      </div>
                    </div>

                    {cameraError && (
                      <p className="text-xs text-red-600 font-semibold mb-2">{cameraError}</p>
                    )}

                    <canvas ref={canvasRef} className="hidden" />

                    {/* Catatan */}
                    {!hasCheckedIn ? (
                      <div className="mt-4">
                        <label className="block sm:text-sm sm:text-[16px] font-semibold text-gray-900 mb-2">
                          Catatan:
                        </label>
                        <textarea
                          value={checkInNote}
                          onChange={(e) => setCheckInNote(e.target.value)}
                          className="w-full px-3 py-2 border border-blue-300 rounded-lg text-gray-900 text-sm sm:text-base bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[80px]"
                          placeholder="Catatan"
                        />
                      </div>
                    ) : hasCheckedIn && !hasCheckedOut ? (
                      <div className="mt-4">
                        <label className="block sm:text-sm sm:text-[16px]  font-semibold text-gray-700 mb-1 sm:mb-2">
                          Catatan:
                        </label>
                        {checkInNote && (
                          <div className=" text-xs sm:text-sm text-gray-600 bg-blue-50 p-2 rounded">
                            Catatan sudah dikirim pada saat check-in: "{checkInNote}"
                          </div>
                        )}
                        <textarea
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-700 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-orange-500 min-h-[80px]"
                          placeholder="Catatan"
                        />
                      </div>
                    ) : (
                      <div className="mt-4 text-sm sm:text-base font-semibold text-gray-800">
                        Catatan dapat digunakan kembali di jam {scheduleInLabel}.
                      </div>
                    )}

                    {/* Info Lokasi Anda Saat Ini */}
                    <div
                      className={`text-sm text-gray-700 ${hasCheckedIn && hasCheckedOut ? "mt-4" : "mt-8"
                        } border-t border-gray-400 pt-4`}
                    >
                      {locating ? (
                        <span className="text-gray-800 font-semibold text-sm mt-2">
                          Memuat...
                        </span>
                      ) : locationError ? (
                        <span className="text-red-600 font-semibold text-sm mt-2">
                          {locationError}
                        </span>
                      ) : currentLocation && outlet ? (
                        <>
                          <div className="font-semibold text-gray-900 mb-2 text-sm sm:text-base">
                            Status Lokasi Anda
                          </div>
                          <div
                            className={`border rounded-lg p-3 ${typeof currentDistance === "number" &&
                              outlet?.gps_tolerance_meters != null
                              ? currentDistance <= Number(outlet.gps_tolerance_meters)
                                ? "bg-green-50 border-green-400"
                                : "bg-red-50 border-red-400"
                              : "bg-gray-50 border-gray-300"
                              }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-gray-800 font-semibold text-sm">
                                {outlet.name}
                              </span>
                              <span
                                className={`text-sm font-semibold ${outlet?.gps_tolerance_meters != null &&
                                  typeof currentDistance === "number"
                                  ? currentDistance <= Number(outlet.gps_tolerance_meters)
                                    ? "text-green-700"
                                    : "text-red-700"
                                  : "text-gray-900"
                                  }`}
                              >
                                {outlet?.gps_tolerance_meters != null &&
                                  typeof currentDistance === "number"
                                  ? currentDistance <= Number(outlet.gps_tolerance_meters)
                                    ? "Jarak Anda Berada di dalam 50 Meter"
                                    : "Jarak Anda Melebihi 50 Meter"
                                  : "Memeriksa jarak..."}
                              </span>
                            </div>
                          </div>
                        </>
                      ) : (
                        <span className="text-gray-800 font-semibold text-sm mt-2">
                          Klik "Lokasi Saat Ini" untuk Melihat Hasilnya.
                        </span>
                      )}
                    </div>

                    {/* Lokasi Saat Ini + Catatan + Info Lokasi + Info Outlet */}
                    <div className="mt-3 sm:mt-4 space-y-2 border-b pb-4 border-gray-400">
                      <button
                        onClick={isBusy ? undefined : requestCurrentLocation}
                        disabled={isBusy}
                        className={`w-full py-1 sm:py-2 text-sm sm:text-base px-4 rounded-lg font-semibold transition-colors ${isBusy
                          ? "bg-blue-300 text-white cursor-not-allowed"
                          : locating
                            ? "bg-blue-600 text-white cursor-wait"
                            : lastLocationTimeout
                              ? "bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                              : hasScannedLocation
                                ? "bg-green-600 hover:bg-green-700 text-white cursor-pointer"
                                : "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                          }`}
                      >
                        {locating
                          ? "Mengambil Lokasi..."
                          : hasScannedLocation
                            ? "Scan Lokasi Lagi"
                            : "Lokasi Saat Ini"}
                      </button>

                      {!currentLocation && buttonLabel !== "Selesai" && (
                        <p className="text-xs text-red-600 font-semibold">
                          Scan lokasi Anda jika ingin melakukan {buttonLabel}.
                        </p>
                      )}
                    </div>

                    {/* Tombol Check in Check Out */}
                    <button
                      onClick={isBusy ? undefined : handleClickAttendance}
                      disabled={buttonDisabled || submitting || checkoutStatus === "loading"}
                      className={`w-full mt-3 sm:mt-6 py-1 sm:py-2 text-sm sm:text-base px-4 rounded-lg font-semibold transition-colors ${buttonDisabled
                        ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                        : buttonLabel === "Check Out"
                          ? "bg-gradient-to-r from-orange-500 via-orange-600 to-orange-700 text-white shadow-md hover:from-orange-600 hover:via-orange-700 hover:to-red-700 cursor-pointer animate-pulse"
                          : "bg-gradient-to-r from-blue-500 via-blue-600 to-blue-700 text-white shadow-md hover:from-blue-600 hover:via-blue-700 hover:to-indigo-700 cursor-pointer animate-pulse"
                        }`}
                    >
                      {buttonLabel}
                    </button>

                    {/* Placeholder: instruksi sebelum absen */}
                    {buttonLabel !== "Selesai" && !isAfterWindow && (
                      <div className="mt-2 text-xs sm:text-sm text-gray-600">
                        {!capturedPhoto && !currentLocation && (
                          <>
                            Untuk melakukan {buttonLabel} Anda harus mengambil gambar dan setelah itu, scan lokasi Anda saat ini.
                          </>
                        )}
                        {!capturedPhoto && currentLocation && (
                          <>
                            Untuk melakukan {buttonLabel} Anda harus mengambil gambar terlebih dahulu.
                          </>
                        )}
                        {capturedPhoto && !currentLocation && (
                          <>
                            Untuk melakukan {buttonLabel} Anda harus scan lokasi Anda saat ini.
                          </>
                        )}
                      </div>
                    )}

                    {isAfterWindow && (
                      <p className="mt-2 text-xs text-gray-700 font-semibold">
                        Waktu Absen telah berakhir, tunggu hingga {scheduleInLabel} besok
                        untuk melakukan Absen lagi.
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* TAB RIWAYAT */}
            {activeTab === "riwayat" && (
              <>
                {/* Riwayat Hari Ini */}
                <div className="mt-2 sm:mt-4">
                  <div className="flex items-center flex-row gap-2">
                    <h2 className="text-md sm:text-lg font-semibold text-gray-900 mb-4 border-b border-gray-500">
                      Absensi Hari Ini
                    </h2>
                  </div>
                  <div className="bg-gray-100 rounded-lg p-4 border border-gray-200">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs sm:text-sm text-gray-600 font-semibold">
                          Waktu Check In:
                        </p>
                        <p className="text-md sm:text-lg font-semibold text-gray-900">
                          {formatTime(today?.check_in_time)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {formatDate(today?.check_in_time)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm text-gray-600 font-semibold">
                          Waktu Check Out:
                        </p>
                        <p className="text-ms sm:text-lg font-semibold text-gray-900">
                          {formatTime(today?.check_out_time)}
                        </p>
                        {today?.check_out_time && (
                          <p className="text-xs text-gray-500">
                            {formatDate(today?.check_out_time)}
                          </p>
                        )}
                      </div>
                    </div>
                    {today?.note && (
                      <div className="mt-1.5 sm:mt-3">
                        <p className="text-xs sm:text-sm text-gray-600 font-semibold">
                          Catatan:
                        </p>
                        <p className="text-xs sm:text-sm text-gray-800">{today.note}</p>
                      </div>
                    )}
                    {(today as any)?.check_in_photo || (today as any)?.check_out_photo ? (
                      <div className="mt-1.5 sm:mt-3">
                        <button
                          type="button"
                          className="text-xs sm:text-sm text-gray-700 hover:text-[#1283e3] font-semibold underline-none hover:underline cursor-pointer"
                          onClick={() => {
                            const t: any = today || {};
                            setDocCheckInPhoto(t.check_in_photo || null);
                            setDocCheckOutPhoto(t.check_out_photo || null);
                            setShowDocModal(true);
                          }}
                        >
                          Dokumentasi Foto
                        </button>
                      </div>
                    ) : null}
                    <div className="mt-1.5 sm:mt-3">
                      <p className="text-xs sm:text-sm text-gray-600 font-semibold">
                        Status Hari Ini:
                      </p>
                      <span
                        className={`flex items-center justify-center px-2 sm:px-2.5 py-1 sm:py-1.5 w-40 rounded-full text-xs sm:text-sm font-semibold ${hasCheckedIn && hasCheckedOut
                          ? "bg-green-100 text-green-800 border border-green-300"
                          : hasCheckedIn
                            ? "bg-yellow-100 text-yellow-800 border border-yellow-300"
                            : "bg-gray-100 text-gray-800 border border-gray-300"
                          } mt-2`}
                      >
                        {hasCheckedIn && hasCheckedOut
                          ? "Hadir (Check Out)"
                          : hasCheckedIn
                            ? "Hadir (Check In)"
                            : "Belum Hadir"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Box Riwayat Absensi Anda */}
                <div className="mt-6 sm:mt-10">
                  <div className="flex items-center flex-row gap-2">
                    <svg
                      className="w-5 sm:w-6 h-5 sm:h-6 text-green-600 -translate-y-2 scale-x-[-1] sm:block hidden"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                      />
                    </svg>
                    <h3 className="text-md sm:text-lg font-semibold text-gray-900 mb-1.5 sm:mb-3">
                      Rekapan Absensi:
                    </h3>
                  </div>
                  <div className="bg-gray-100 border border-gray-400 rounded-lg p-3">
                    <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                      {loadingRecords ? (
                        <div className="text-gray-800 font-semibold text-sm text-center py-6">
                          Memuat riwayat...
                        </div>
                      ) : records.length === 0 ? (
                        <div className="text-gray-800 font-semibold text-sm text-center py-6">
                          Belum ada riwayat
                        </div>
                      ) : (
                        records.map((r) => (
                          <div
                            key={r.id}
                            className="bg-gray-50 border rounded-lg p-3 flex items-center justify-between"
                          >
                            <div>
                              <div className="text-xs sm:text-sm font-medium text-gray-900 mb-1">
                                <span className="font-semibold">Tanggal:</span>{" "}
                                {formatDate(r.check_in_time)}
                              </div>
                              <div className="text-xs sm:text-sm text-gray-600 font-semibold">
                                Check In: {formatTime(r.check_in_time)} | Check Out:{" "}
                                {formatTime(r.check_out_time)}
                              </div>
                              <div className="text-xs sm:text-sm text-gray-600 mt-0.5">
                                <span className="font-semibold">Catatan:</span>{" "}
                                {r.note || "-"}
                              </div>
                              <div className="text-xs sm:text-sm text-gray-600 mt-0.5">
                                {(r as any).check_in_photo || (r as any).check_out_photo ? (
                                  <button
                                    type="button"
                                    className="font-semibold text-gray-700 hover:text-[#1283e3] underline-none hover:underline cursor-pointer"
                                    onClick={() => {
                                      const rec: any = r;
                                      setDocCheckInPhoto(rec.check_in_photo || null);
                                      setDocCheckOutPhoto(rec.check_out_photo || null);
                                      setShowDocModal(true);
                                    }}
                                  >
                                    Dokumentasi Foto
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Konfirmasi Update Catatan */}
      {showUpdateNoteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h4 className="text-lg font-semibold text-gray-900 mb-2">Update Catatan</h4>
            <p className="text-sm text-gray-700 mb-4">
              Catatan sudah dikirim pada saat check-in. Apakah Anda yakin ingin
              mengupdate catatan Anda, dengan resiko catatan yang pertama dihapus?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowUpdateNoteConfirm(false);
                  setShowConfirmOut(true);
                }}
                className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700"
              >
                Ya, Update
              </button>
              <button
                onClick={() => {
                  setShowUpdateNoteConfirm(false);
                  setNote(checkInNote);
                }}
                className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Universal Alert Modal */}
      {appAlert && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4">
          <div className="bg-white rounded-xl p-0 w-full max-w-sm relative overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-red-500"></div>
            <div className="p-6">
              <div className="flex flex-col items-center text-center gap-4">
                <div className="shrink-0 w-14 h-14 rounded-full bg-red-100 flex items-center justify-center text-red-600 shadow-sm border border-red-200">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-xl font-bold text-gray-900 mb-2">{appAlert.title}</h4>
                  <p className="text-sm text-gray-700 leading-relaxed max-w-[280px] mx-auto">
                    {appAlert.message}
                  </p>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 p-4 border-t border-gray-100 flex justify-center">
              <button
                onClick={() => setAppAlert(null)}
                className="w-full sm:w-auto px-10 py-2.5 bg-white border border-gray-300 font-semibold text-gray-800 rounded-lg hover:bg-gray-100 transition-colors shadow-sm active:scale-95"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Konfirmasi Check Out */}
      {showConfirmOut && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h4 className="text-lg font-semibold text-gray-900 mb-2">Konfirmasi Check Out</h4>
            <p className="text-sm text-gray-700 mb-4">
              Apakah anda yakin ingin melakukan Check Out pada jam{" "}
              {now.toLocaleTimeString("id-ID", { hour12: false, timeZone: "Asia/Jakarta" })}?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  if (checkoutStatus === "loading" || checkoutStatus === "success") return;
                  if (checkoutStatus === "error" || checkoutStatus === "retry") {
                    setCheckoutStatus("idle");
                  }
                  confirmCheckout(true);
                }}
                disabled={checkoutStatus === "loading" || checkoutStatus === "success"}
                className={
                  "flex-1 py-2 rounded-lg font-semibold " +
                  (checkoutStatus === "error" || checkoutStatus === "retry"
                    ? "bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                    : checkoutStatus === "success"
                      ? "bg-green-600 text-white cursor-not-allowed"
                      : checkoutStatus === "loading"
                        ? "bg-green-500 text-white cursor-wait"
                        : "bg-green-600 text-white hover:bg-green-700 cursor-pointer")
                }
              >
                {checkoutButtonLabel}
              </button>
              <button
                onClick={() => confirmCheckout(false)}
                className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300"
              >
                Tidak
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Overlay status kirim laporan absen (check-in / check-out) */}
      {checkoutStatus !== "idle" && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-sm text-center">
            {checkoutStatus === "loading" && (
              <>
                <p className="text-base font-semibold text-gray-900 mb-2">
                  Mengirim Laporan Absen...
                </p>
                <p className="text-sm text-gray-600">
                  Mohon tunggu sebentar.
                </p>
              </>
            )}
            {checkoutStatus === "success" && (
              <>
                <p className="text-base font-semibold text-green-700 mb-2">
                  Berhasil menyimpan laporan.
                </p>
              </>
            )}
            {(checkoutStatus === "error" || checkoutStatus === "retry") && (
              <>
                <p className="text-base font-semibold text-red-700 mb-2">
                  Laporan gagal disimpan!!
                </p>
                <div className="mt-4 flex gap-3 justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      if (lastActionType === "checkin") {
                        handleClickAttendance();
                      } else if (lastActionType === "checkout") {
                        confirmCheckout(true);
                      }
                    }}
                    className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                  >
                    Coba lagi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutStatus("idle");
                    }}
                    className="px-4 py-1.5 rounded-lg bg-gray-200 text-gray-800 text-sm font-semibold hover:bg-gray-300"
                  >
                    Tutup
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Dokumentasi Modal: menampilkan foto Check In & Check Out */}
      {showDocModal && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center z-[70] p-4"
          onClick={() => {
            setShowDocModal(false);
            setDocCheckInPhoto(null);
            setDocCheckOutPhoto(null);
          }}
        >
          <div
            className="bg-white rounded-xl shadow-2xl max-w-3xl w-full p-4 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                Dokumentasi Absensi
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowDocModal(false);
                  setDocCheckInPhoto(null);
                  setDocCheckOutPhoto(null);
                }}
                className="text-gray-600 hover:text-red-600 cursor-pointer text-lg font-semibold"
              >
                ×
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm font-semibold text-gray-700 mb-1">
                  Foto Check In
                </span>
                <div className="border border-gray-300 bg-gray-50 rounded-lg overflow-hidden flex items-center justify-center aspect-square">
                  {docCheckInPhoto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={docCheckInPhoto}
                      alt="Foto Check In"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-xs sm:text-sm text-gray-400">
                      Tidak ada foto Check In
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-xs sm:text-sm font-semibold text-gray-700 mb-1">
                  Foto Check Out
                </span>
                <div className="border border-gray-300 bg-gray-50 rounded-lg overflow-hidden flex items-center justify-center aspect-square">
                  {docCheckOutPhoto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={docCheckOutPhoto}
                      alt="Foto Check Out"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-xs sm:text-sm text-gray-400">
                      Tidak ada foto Check Out
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}