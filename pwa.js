export function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;

    const register = () => {
        navigator.serviceWorker.register(new URL("./sw.js", import.meta.url), {
            scope: new URL("./", import.meta.url).pathname
        }).catch(error => {
            console.error("Service Worker konnte nicht registriert werden:", error);
        });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
}
