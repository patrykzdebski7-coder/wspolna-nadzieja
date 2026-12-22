const RENDER_API_BASE = "https://api.render.com/v1";

function safeText(value, max = 180) {
  return String(value ?? "").replace(/[\\r\\n\\t]/g, " ").slice(0, max);
}

export async function loadRenderReadOnlySnapshot() {
  const apiKey = process.env.RENDER_API_KEY;
  const serviceId = process.env.RENDER_SERVICE_ID;
  if (!apiKey || !serviceId) {
    return {
      configured: false,
      serviceConfigured: Boolean(serviceId),
      message: "Dodaj RENDER_API_KEY i RENDER_SERVICE_ID w sekcji Environment usługi Render."
    };
  }
  if (!/^srv-[A-Za-z0-9]+$/.test(serviceId)) {
    return { configured: true, available: false, error: "Nieprawidłowy identyfikator usługi Render." };
  }

  const request = async path => {
    const response = await fetch(RENDER_API_BASE + path, {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      redirect: "error"
    });
    if (!response.ok) throw new Error("Render API HTTP " + response.status);
    return response.json();
  };

  try {
    const [service, deploys] = await Promise.all([
      request("/services/" + encodeURIComponent(serviceId)),
      request("/services/" + encodeURIComponent(serviceId) + "/deploys?limit=5")
    ]);
    const serviceData = service?.service || service;
    const deployItems = Array.isArray(deploys) ? deploys : deploys?.items || [];
    return {
      configured: true,
      available: true,
      access: "Wyłącznie GET w tym module; klucz pozostaje po stronie serwera.",
      service: {
        id: safeText(serviceData?.id, 80),
        name: safeText(serviceData?.name),
        type: safeText(serviceData?.type, 80),
        status: safeText(serviceData?.suspended ? "suspended" : serviceData?.status || "unknown", 80),
        updatedAt: safeText(serviceData?.updatedAt || serviceData?.updated_at, 80)
      },
      recentDeploys: deployItems.slice(0, 5).map(item => {
        const deploy = item?.deploy || item;
        return {
          id: safeText(deploy?.id, 80),
          status: safeText(deploy?.status, 80),
          commit: safeText(deploy?.commit?.id, 16),
          message: safeText(deploy?.commit?.message || deploy?.trigger, 180),
          createdAt: safeText(deploy?.createdAt || deploy?.created_at, 80),
          finishedAt: safeText(deploy?.finishedAt || deploy?.finished_at, 80)
        };
      })
    };
  } catch (error) {
    return {
      configured: true,
      available: false,
      error: safeText(error.message, 180)
    };
  }
}
