const PRAYERS = [
  ["Fajr", "الفجر"],
  ["Dhuhr", "الظهر"],
  ["Asr", "العصر"],
  ["Maghrib", "المغرب"],
  ["Isha", "العشاء"]
];

function json(data, status = 200, origin = "*") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Cache-Control": "no-store"
    }
  });
}

function validSubscriptionId(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function localDate(date, timezone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return p.year + "-" + p.month + "-" + p.day;
}

function aladhanDate(date, timezone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return p.day + "-" + p.month + "-" + p.year;
}

async function refreshTimings(env, subscriber, dateKey, now) {
  const dateForApi = aladhanDate(now, subscriber.timezone);
  const url = new URL("https://api.aladhan.com/v1/timings/" + dateForApi);
  url.searchParams.set("latitude", String(subscriber.latitude));
  url.searchParams.set("longitude", String(subscriber.longitude));
  url.searchParams.set("iso8601", "true");
  if (subscriber.country_code === "DZ") url.searchParams.set("method", "19");

  const response = await fetch(url.toString(), {
    headers: { "Accept": "application/json" }
  });
  if (!response.ok) throw new Error("AlAdhan HTTP " + response.status);

  const payload = await response.json();
  const timings = payload && payload.data && payload.data.timings;
  if (payload.code !== 200 || !timings) throw new Error("Invalid prayer timings response");

  await env.DB.prepare(
    "UPDATE prayer_subscribers SET prayer_date = ?, timings_json = ?, updated_at = ? WHERE subscription_id = ?"
  ).bind(dateKey, JSON.stringify(timings), Math.floor(Date.now() / 1000), subscriber.subscription_id).run();

  return timings;
}

async function sendPrayerPush(env, subscriber, prayerKey, prayerArabic, dateKey) {
  const response = await fetch("https://api.onesignal.com/notifications?c=push", {
    method: "POST",
    headers: {
      "Authorization": "Key " + env.ONESIGNAL_REST_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      app_id: env.ONESIGNAL_APP_ID,
      include_subscription_ids: [subscriber.subscription_id],
      headings: { ar: "حان وقت صلاة " + prayerArabic },
      contents: { ar: "حيّ على الصلاة، حيّ على الفلاح" },
      url: env.APP_URL,
      data: {
        type: "prayer_time",
        prayer: prayerKey,
        prayer_date: dateKey
      }
    })
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error("OneSignal HTTP " + response.status + ": " + JSON.stringify(result));
  }
  return result;
}

async function handleRequest(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowedOrigin = env.ALLOWED_ORIGIN || "https://saadjoji.github.io";
  if (origin && origin !== allowedOrigin) return json({ error: "Origin not allowed" }, 403, allowedOrigin);

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": allowedOrigin,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400"
      }
    });
  }

  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/health") {
    return json({ ok: true, service: "noor-quran-prayer-push" }, 200, allowedOrigin);
  }

  if (request.method === "POST" && url.pathname === "/register") {
    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Invalid JSON" }, 400, allowedOrigin); }

    const subscriptionId = body.subscriptionId;
    const lat = Number(body.latitude);
    const lon = Number(body.longitude);
    const timezone = String(body.timezone || "");
    const countryCode = String(body.countryCode || "").toUpperCase().slice(0, 2);
    const enabled = body.enabled === true;
    const allowedPrayers = new Set(PRAYERS.map(x => x[0]));
    const prayers = Array.isArray(body.prayers)
      ? [...new Set(body.prayers.filter(x => allowedPrayers.has(x)))]
      : PRAYERS.map(x => x[0]);

    if (!validSubscriptionId(subscriptionId)) return json({ error: "Invalid OneSignal subscription ID" }, 400, allowedOrigin);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      return json({ error: "Invalid coordinates" }, 400, allowedOrigin);
    }
    if (timezone.length > 80 || !timezone.includes("/")) return json({ error: "Invalid timezone" }, 400, allowedOrigin);

    await env.DB.prepare(
      `INSERT INTO prayer_subscribers
       (subscription_id, latitude, longitude, timezone, country_code, enabled, prayers_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(subscription_id) DO UPDATE SET
         latitude = excluded.latitude,
         longitude = excluded.longitude,
         timezone = excluded.timezone,
         country_code = excluded.country_code,
         enabled = excluded.enabled,
         prayers_json = excluded.prayers_json,
         updated_at = excluded.updated_at`
    ).bind(
      subscriptionId, lat, lon, timezone, countryCode, enabled ? 1 : 0,
      JSON.stringify(prayers), Math.floor(Date.now() / 1000)
    ).run();

    return json({ ok: true, enabled, selectedPrayers: prayers.length }, 200, allowedOrigin);
  }

  if (request.method === "POST" && url.pathname === "/history") {
    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Invalid JSON" }, 400, allowedOrigin); }
    const subscriptionId = body.subscriptionId;
    if (!validSubscriptionId(subscriptionId)) return json({ error: "Invalid subscription ID" }, 400, allowedOrigin);
    const subscriber = await env.DB.prepare(
      "SELECT 1 FROM prayer_subscribers WHERE subscription_id = ? AND enabled = 1"
    ).bind(subscriptionId).first();
    if (!subscriber) return json({ error: "Device not registered" }, 404, allowedOrigin);
    const { results = [] } = await env.DB.prepare(
      "SELECT prayer_date, prayer_key, sent_at FROM prayer_deliveries WHERE subscription_id = ? ORDER BY sent_at DESC LIMIT 30"
    ).bind(subscriptionId).all();
    const names = Object.fromEntries(PRAYERS);
    return json({
      ok: true,
      items: results.map(item => ({
        date: item.prayer_date,
        prayer: item.prayer_key,
        prayerName: names[item.prayer_key] || item.prayer_key,
        sentAt: item.sent_at
      }))
    }, 200, allowedOrigin);
  }

  if (request.method === "POST" && url.pathname === "/unregister") {
    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Invalid JSON" }, 400, allowedOrigin); }
    if (!validSubscriptionId(body.subscriptionId)) return json({ error: "Invalid subscription ID" }, 400, allowedOrigin);
    await env.DB.prepare("DELETE FROM prayer_subscribers WHERE subscription_id = ?")
      .bind(body.subscriptionId).run();
    return json({ ok: true }, 200, allowedOrigin);
  }

  return json({ error: "Not found" }, 404, allowedOrigin);
}

async function scheduled(event, env, ctx) {
  if (!env.ONESIGNAL_REST_API_KEY) {
    console.error("Missing ONESIGNAL_REST_API_KEY secret");
    return;
  }

  const { results = [] } = await env.DB.prepare(
    "SELECT * FROM prayer_subscribers WHERE enabled = 1"
  ).all();

  const now = new Date();
  const nowMs = now.getTime();

  for (const subscriber of results) {
    try {
      const dateKey = localDate(now, subscriber.timezone);
      let timings = subscriber.timings_json ? JSON.parse(subscriber.timings_json) : null;
      if (subscriber.prayer_date !== dateKey || !timings) {
        timings = await refreshTimings(env, subscriber, dateKey, now);
      }

      const selected = new Set(JSON.parse(subscriber.prayers_json || "[]"));
      for (const [key, arabicName] of PRAYERS) {
        if (!selected.has(key)) continue;
        const target = Date.parse(timings[key]);
        if (!Number.isFinite(target) || nowMs < target || nowMs >= target + 3 * 60 * 1000) continue;

        const alreadySent = await env.DB.prepare(
          "SELECT 1 FROM prayer_deliveries WHERE subscription_id = ? AND prayer_date = ? AND prayer_key = ?"
        ).bind(subscriber.subscription_id, dateKey, key).first();
        if (alreadySent) continue;

        await sendPrayerPush(env, subscriber, key, arabicName, dateKey);
        await env.DB.prepare(
          "INSERT OR IGNORE INTO prayer_deliveries (subscription_id, prayer_date, prayer_key, sent_at) VALUES (?, ?, ?, ?)"
        ).bind(subscriber.subscription_id, dateKey, key, Math.floor(Date.now() / 1000)).run();
      }
    } catch (error) {
      console.error("Prayer push failed for subscription", subscriber.subscription_id, error);
    }
  }
}

export default {
  fetch(request, env, ctx) {
    return handleRequest(request, env);
  },
  scheduled(event, env, ctx) {
    return scheduled(event, env, ctx);
  }
};
