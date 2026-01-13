import { useMemo, useState, useEffect } from "react";

export function useAppVersion() {
  const deployedVersion = useMemo(() => {
    if (
      typeof process !== "undefined" &&
      process.env.NEXT_PUBLIC_APP_BASE_VERSION
    ) {
      return String(process.env.NEXT_PUBLIC_APP_BASE_VERSION);
    }
    return "1.0"; // default when not provided
  }, []);

  const [storedVersion, setStoredVersion] = useState<string>(deployedVersion);
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [month, setMonth] = useState<string>("");

  useEffect(() => {
    setYear(new Date().getFullYear());
    
    const monthNames = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    setMonth(monthNames[new Date().getMonth()]);
    
    try {
      const sv = localStorage.getItem("app_version");
      if (sv) setStoredVersion(sv);
      else localStorage.setItem("app_version", deployedVersion);
    } catch {}
  }, [deployedVersion]);

  const hasUpdate = deployedVersion !== storedVersion;

  const updateVersion = () => {
    try {
      if (hasUpdate) {
        localStorage.setItem("app_version", deployedVersion);
        setStoredVersion(deployedVersion);
      }
    } catch {}
  };

  const triggerRefresh = () => {
    try {
      const evt = new KeyboardEvent("keydown", {
        key: "R",
        code: "KeyR",
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(evt);
    } catch {}

    try {
      setTimeout(() => {
        window.location.reload();
      }, 50);
    } catch {}
  };

  return {
    deployedVersion,
    storedVersion,
    displayVersion: `V${storedVersion}`,
    year,
    month,
    hasUpdate,
    updateVersion,
    triggerRefresh,
  };
}
