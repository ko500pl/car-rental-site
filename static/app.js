(function () {
  "use strict";
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    });
  }
  var promptEvent = null;
  /* iPhone-ს ინსტალაციის ღილაკი არ აქვს — მხოლოდ ახსნა, რომელიც ჰედერის
     მენიუდან იხსნება. [სათაური, ახსნა, დახურვა] */
  var copy = {
    ka: ["RentUp აპლიკაცია", "Safari-ში: გაზიარება (Share) → მთავარ ეკრანზე დამატება (Add to Home Screen)", "დახურვა"],
    en: ["RentUp app", "In Safari: Share → Add to Home Screen", "Close"],
    ru: ["Приложение RentUp", "В Safari: Поделиться → На экран «Домой»", "Закрыть"],
    fa: ["اپلیکیشن RentUp", "در Safari: هم‌رسانی (Share) ← افزودن به صفحهٔ اصلی (Add to Home Screen)", "بستن"],
    he: ["אפליקציית RentUp", "ב-Safari: שיתוף ← הוספה למסך הבית", "סגירה"],
    ar: ["تطبيق RentUp", "في Safari: مشاركة ← إضافة إلى الشاشة الرئيسية", "إغلاق"]
  };
  function language() {
    var value = (document.documentElement.lang || "ka").toLowerCase().split("-")[0];
    return copy[value] ? value : "en";
  }
  function standalone() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  }
  /* ბარათი თავისით აღარასოდეს ჩნდება: რეკლამიდან შემოსულ კლიენტს ეკრანს
     უფარავდა და iPhone-ზე მისი ღილაკი არაფერს აკეთებდა. იხსნება მხოლოდ
     ჰედერის მენიუში iPhone-ის პუნქტზე შეხებით. */
  function showIosHelp() {
    if (standalone() || document.getElementById("app-install-card")) return;
    var text = copy[language()];
    var card = document.createElement("aside");
    card.id = "app-install-card";
    card.className = "app-install-card";
    card.setAttribute("aria-label", text[0]);
    card.innerHTML = '<img src="/assets/app-icon-192.png" alt="">' +
      '<div><strong>' + text[0] + '</strong><span>' + text[1] + '</span></div>' +
      '<button type="button" class="app-install-close" aria-label="' + text[2] + '">×</button>';
    card.querySelector(".app-install-close").addEventListener("click", function () { card.remove(); });
    document.body.appendChild(card);
  }
  function toggleEntry(selector, on) {
    Array.prototype.forEach.call(document.querySelectorAll(selector), function (el) { el.hidden = !on; });
  }
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    promptEvent = event;
    toggleEntry("[data-app-install]", true);
  });
  window.FH_INSTALL_APP = function () {
    if (!promptEvent) return Promise.resolve(false);
    promptEvent.prompt();
    return promptEvent.userChoice.then(function (choice) {
      promptEvent = null;
      toggleEntry("[data-app-install]", false);
      return choice.outcome === "accepted";
    });
  };
  window.FH_SHOW_IOS_INSTALL = showIosHelp;
  document.addEventListener("click", function (event) {
    var install = event.target.closest("[data-app-install]");
    var button = install || event.target.closest("[data-ios-install]");
    if (!button) return;
    var menu = button.closest("details");
    if (menu) menu.removeAttribute("open");
    if (install) window.FH_INSTALL_APP(); else showIosHelp();
  });
  window.addEventListener("appinstalled", function () { toggleEntry("[data-app-install]", false); });
  /* Instagram-ის, Facebook-ისა და TikTok-ის ჩაშენებულ ბრაუზერს მისამართში
     „Safari/" არ უწერია და „Add to Home Screen"-იც არ აქვს — იქ პუნქტი დამალულია. */
  var ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua) && /safari\//i.test(ua) && !standalone()) toggleEntry("[data-ios-install]", true);
})();
