export async function updateApp() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator))
    return "Updates are available in the published app.";
  if (!navigator.onLine) return "Connect to the internet to check for updates.";
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration)
    throw Error("Offline storage is not ready. Reload and retry.");
  await registration.update();
  const worker = registration.waiting || registration.installing;
  if (!worker) return "You’re running the latest version.";
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => finish(false), 45000);
    function finish(ok: boolean) {
      clearTimeout(timer);
      worker!.removeEventListener("statechange", check);
      if (ok) resolve();
      else reject(Error("Update incomplete. Please retry."));
    }
    function check() {
      if (worker!.state === "installed") worker!.postMessage("APPLY_UPDATE");
      if (worker!.state === "activated") finish(true);
      if (worker!.state === "redundant") finish(false);
    }
    worker.addEventListener("statechange", check);
    check();
  });
  location.reload();
  return "Opening the updated app…";
}
