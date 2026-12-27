<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ham-z-astra — Cihaz Rehber Paneli</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 760px; margin: 2rem auto; padding: 0 1rem; line-height: 1.5; }
    .row { display: grid; gap: 0.75rem; margin-bottom: 1rem; }
    label { font-weight: 600; display: block; margin-bottom: 0.25rem; }
    input, select, button { padding: 0.6rem 0.75rem; font-size: 1rem; }
    button { cursor: pointer; }
    .card { border: 1px solid #d0d7de; border-radius: 8px; padding: 1rem; margin-top: 1rem; }
    .muted { color: #57606a; font-size: 0.9rem; }
  </style>
</head>
<body>
  <h1>Cihaz Bilgisi ve Rehber Eşleştirme</h1>
  <p class="muted">
    Not: Tarayıcı üzerinden bağlı cihaza yazılım yükleme veya kilit sıfırlama yapılmaz.
    Yalnızca cihaz bilgisi kaydı ve resmi/kayıtlı destek bağlantıları gösterilir.
  </p>

  <form id="deviceForm" class="row">
    <div>
      <label for="brand">Marka</label>
      <input id="brand" name="brand" placeholder="Örn: Samsung, Lenovo, Apple" required />
    </div>
    <div>
      <label for="model">Model</label>
      <input id="model" name="model" placeholder="Örn: Tab A9, iPad 9. Nesil" required />
    </div>
    <div>
      <label for="osVersion">Sistem / Sürüm</label>
      <input id="osVersion" name="osVersion" placeholder="Örn: Android 14 / One UI 6" />
    </div>
    <div>
      <label for="issue">Sorun Türü</label>
      <select id="issue" name="issue">
        <option value="account-lock">Sıfırlama sonrası hesap doğrulama (FRP/Activation)</option>
        <option value="bootloop">Açılışta takılma / yazılım hatası</option>
        <option value="battery-usb">Şarj / Type-C bağlantı sorunu</option>
      </select>
    </div>
    <button type="submit">Sorunu Onayla</button>
  </form>

  <div id="result" class="card" hidden></div>

  <script>
    // Dış sitelerden otomatik kazıma yerine yalnızca kendi onayladığınız resmi kaynakları ekleyin.
    const OFFICIAL_GUIDES = {
      "account-lock": [
        { title: "Google Hesap Kurtarma Yardımı", url: "https://accounts.google.com/signin/recovery" },
        { title: "Apple iCloud / Aktivasyon Kilidi Desteği", url: "https://support.apple.com/tr-tr/108934" }
      ],
      "bootloop": [
        { title: "Android Kurtarma ve Güncelleme Yardımı", url: "https://support.google.com/android/" }
      ],
      "battery-usb": [
        { title: "Donanım ve Bağlantı Sorun Giderme", url: "https://support.google.com/android/" }
      ]
    };

    const form = document.getElementById("deviceForm");
    const result = document.getElementById("result");

    function safeUrl(raw) {
      try {
        const parsed = new URL(raw);
        return (parsed.protocol === "https:" || parsed.protocol === "http:") ? parsed.href : null;
      } catch {
        return null;
      }
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const profile = {
        brand: form.brand.value.trim(),
        model: form.model.value.trim(),
        osVersion: form.osVersion.value.trim() || "Belirtilmedi",
        issue: form.issue.value,
        browserInfo: navigator.userAgent,
        updatedAt: new Date().toISOString()
      };

      localStorage.setItem("ham_z_astra_device", JSON.stringify(profile));

      const guides = OFFICIAL_GUIDES[profile.issue] || [];
      result.hidden = false;
      result.innerHTML = "";

      const heading = document.createElement("h2");
      heading.textContent = "Onaylanan Cihaz Kaydı";

      const meta = document.createElement("p");
      meta.textContent = `${profile.brand} ${profile.model} (${profile.osVersion}) — Sorun: ${profile.issue}`;

      const list = document.createElement("ul");
      for (const item of guides) {
        const validUrl = safeUrl(item.url);
        if (!validUrl) continue;
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = validUrl;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = item.title;
        li.appendChild(a);
        list.appendChild(li);
      }

      result.append(heading, meta, list);
    });
  </script>
</body>
</html>
