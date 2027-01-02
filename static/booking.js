/* Static-first rental inquiry: contextual WhatsApp plus the Firestore booking request. */
(function () {
  var TEXT = {
    ka: { busy: "ამ თარიღებზე ეს მოდელი დაკავებული ჩანს — მოთხოვნას მაინც განვიხილავთ.", choose: "მიუთითეთ დაწყებისა და დასრულების თარიღები.", invalid: "დაბრუნების თარიღი დაწყებაზე ადრე ვერ იქნება.", day: "1 დღე", days: "დღე", rate: "დღიური ფასი", total: "ქირა", deposit: "დეპოზიტი", due: "გადასახდელი", login: "მოთხოვნის გასაგზავნად შედით ანგარიშში.", sending: "იგზავნება…", success: "მოთხოვნა მიღებულია. მალე დაგიკავშირდებით მანქანისა და დეტალების დასადასტურებლად.", failed: "მოთხოვნა ვერ გაიგზავნა. მოგვწერეთ WhatsApp-ზე ან დაგვირეკეთ — რაც შეავსეთ, აქვე რჩება.", queued: "მოთხოვნა ჯერ ვერ გაიგზავნა — კავშირი სუსტია. მოგვწერეთ WhatsApp-ზე ან დაგვირეკეთ. თუ ამ გვერდს ღიად დატოვებთ, კავშირის აღდგენისას მოთხოვნა თავადაც გაიგზავნება.", tooLong: "ერთ მოთხოვნაში მაქსიმუმ 365 ღამეა შესაძლებელი. შეამოკლეთ პერიოდი ან მოგვწერეთ WhatsApp-ზე.", season: "ივლის–აგვისტოს სეზონური {p}% უკვე ჩათვლილია ქირაში: {s}", seasonPart: "ივლის–აგვისტოს სეზონური {p}% უკვე ჩათვლილია ქირაში: {d} ღამიდან {n} ღამეზე, {s}", priceChanged: "ფასი ახლახან განახლდა. გთხოვთ, გადაამოწმოთ და თავიდან გაგზავნოთ.", recheck: "გაგზავნისას მონაცემები შეიცვალა. გთხოვთ, გადაამოწმოთ და თავიდან გაგზავნოთ.", errName: "ჩაწერეთ სახელი (მინიმუმ 2 ასო).", errPhone: "ჩაწერეთ ტელეფონის ნომერი ციფრებით (მინიმუმ 5 ციფრი).", errEmail: "შეამოწმეთ ელფოსტის მისამართი.", errPast: "ეს თარიღი უკვე გავიდა.", errLong: "ტექსტი ძალიან გრძელია, შეამოკლეთ.", unavailable: "ეს მანქანა ამჟამად მიუწვდომელია.", wayFee: "სხვა ქალაქში დატოვება: {s}", wayAsk: "სხვა ქალაქში დატოვების საფასური ოფისთან თანხმდება.", wayCheck: "საფასური მოწმდება…", wayTell: "მოგვწერეთ WhatsApp-ზეც, რომ მანქანას სხვა ქალაქში ტოვებთ — ეს მოთხოვნაში ვერ ჩაიწერა.", wayCity: "ქალაქი", errCity: "ჩაწერეთ ქალაქი (მინიმუმ 2 ასო)." },
    en: { busy: "This model looks fully booked for these dates — we will still review your request.", choose: "Choose start and end dates.", invalid: "The return date can't be before the start date.", day: "1 day", days: "days", rate: "Daily rate", total: "Rental", deposit: "Deposit", due: "Payment due", login: "Sign in to send the request.", sending: "Sending…", success: "Request received. We'll contact you shortly to confirm the car and the details.", failed: "The request could not be sent. Message us on WhatsApp or call us — everything you typed is still here.", queued: "The request has not been sent yet — the connection is weak. Message us on WhatsApp or call us. If you keep this page open, the request will also send itself when the connection returns.", tooLong: "A single request can cover at most 365 nights. Shorten the period or message us on WhatsApp.", season: "The July–August seasonal {p}% is already included in the rental: {s}", seasonPart: "The July–August seasonal {p}% is already included in the rental: {n} of {d} nights, {s}", priceChanged: "The price was just updated. Please check it and send again.", recheck: "The details changed while sending. Please check them and send again.", errName: "Enter your name (at least 2 letters).", errPhone: "Enter a phone number in digits (at least 5).", errEmail: "Check the email address.", errPast: "This date has already passed.", errLong: "This text is too long, please shorten it.", unavailable: "This car is currently unavailable.", wayFee: "Leaving the car in another city: {s}", wayAsk: "The fee for leaving the car in another city is agreed with the office.", wayCheck: "Checking the fee…", wayTell: "Please tell us on WhatsApp too that you will leave the car in another city — the request could not record it.", wayCity: "City", errCity: "Enter the city (at least 2 letters)." },
    ru: { busy: "Похоже, на эти даты эта модель занята — мы всё равно рассмотрим ваш запрос.", choose: "Укажите даты начала и окончания.", invalid: "Дата возврата не может быть раньше даты начала.", day: "1 дн.", days: "дн.", rate: "Цена в день", total: "Аренда", deposit: "Депозит", due: "К оплате", login: "Войдите, чтобы отправить запрос.", sending: "Отправка…", success: "Заявка получена. Мы скоро свяжемся с вами, чтобы подтвердить автомобиль и детали.", failed: "Не удалось отправить заявку. Напишите нам в WhatsApp или позвоните — всё, что вы ввели, сохранилось здесь.", season: "Сезонная надбавка июля–августа {p}% уже включена в стоимость аренды: {s}", seasonPart: "Сезонная надбавка июля–августа {p}% уже включена в стоимость аренды: {n} из {d} ночей, {s}", queued: "Заявка пока не отправлена — слабая связь. Напишите нам в WhatsApp или позвоните. Если оставить страницу открытой, заявка отправится сама, когда связь восстановится.", tooLong: "Одна заявка — не более 365 ночей. Сократите срок или напишите нам в WhatsApp.", priceChanged: "Цена только что обновилась. Проверьте её и отправьте ещё раз.", recheck: "Во время отправки данные изменились. Проверьте их и отправьте ещё раз.", errName: "Введите имя (не менее 2 букв).", errPhone: "Введите номер телефона цифрами (не менее 5).", errEmail: "Проверьте адрес эл. почты.", errPast: "Эта дата уже прошла.", errLong: "Текст слишком длинный, сократите его.", unavailable: "Этот автомобиль сейчас недоступен.", wayFee: "Возврат в другом городе: {s}", wayAsk: "Стоимость возврата в другом городе согласовывается с офисом.", wayCheck: "Проверяем стоимость…", wayTell: "Напишите нам и в WhatsApp, что вернёте автомобиль в другом городе, — в заявку это не записалось.", wayCity: "Город", errCity: "Укажите город (не менее 2 букв)." },
    fa: { busy: "به نظر می‌رسد این خودرو در این تاریخ‌ها رزرو شده است — با این حال درخواست شما را بررسی می‌کنیم.", choose: "تاریخ شروع و پایان را انتخاب کنید.", invalid: "تاریخ بازگشت نمی‌تواند پیش از تاریخ شروع باشد.", day: "یک روز", days: "روز", rate: "نرخ روزانه", total: "اجاره", deposit: "ودیعه", due: "مبلغ پرداخت", login: "برای ارسال درخواست وارد شوید.", sending: "در حال ارسال…", success: "درخواست شما دریافت شد. به‌زودی برای تأیید خودرو و جزئیات با شما تماس می‌گیریم.", failed: "درخواست ارسال نشد. در واتساپ به ما پیام بدهید یا تماس بگیرید — هر چه نوشته‌اید همین‌جا باقی مانده است.", season: "ضریب فصلی {p}% ژوئیه و اوت در مبلغ اجاره لحاظ شده است: {s}", seasonPart: "ضریب فصلی {p}% ژوئیه و اوت در مبلغ اجاره لحاظ شده است: {n} شب از {d} شب، {s}", queued: "درخواست هنوز ارسال نشده است — اتصال ضعیف است. در واتساپ به ما پیام بدهید یا تماس بگیرید. اگر این صفحه باز بماند، با برقراری اتصال، درخواست خودبه‌خود هم ارسال می‌شود.", tooLong: "هر درخواست حداکثر ۳۶۵ شب را پوشش می‌دهد. مدت را کوتاه‌تر کنید یا در واتساپ به ما پیام بدهید.", priceChanged: "قیمت همین حالا به‌روز شد. لطفاً آن را بررسی کنید و دوباره ارسال کنید.", recheck: "اطلاعات هنگام ارسال تغییر کرد. لطفاً بررسی کنید و دوباره ارسال کنید.", errName: "نام خود را وارد کنید (حداقل ۲ حرف).", errPhone: "شماره تلفن را با رقم وارد کنید (حداقل ۵ رقم).", errEmail: "نشانی ایمیل را بررسی کنید.", errPast: "این تاریخ گذشته است.", errLong: "متن خیلی طولانی است، کوتاه‌ترش کنید.", unavailable: "این خودرو در حال حاضر در دسترس نیست.", wayFee: "بازگرداندن در شهر دیگر: {s}", wayAsk: "هزینهٔ بازگرداندن خودرو در شهر دیگر با دفتر هماهنگ می‌شود.", wayCheck: "در حال بررسی هزینه…", wayTell: "لطفاً در واتساپ هم به ما پیام بدهید که خودرو را در شهر دیگر بازمی‌گردانید — این مورد در درخواست ثبت نشد.", wayCity: "شهر", errCity: "نام شهر را وارد کنید (حداقل ۲ حرف)." },
    he: { busy: "בתאריכים אלה הרכב נראה תפוס — נבדוק את הבקשה בכל מקרה.", choose: "בחרו תאריכי התחלה וסיום.", invalid: "תאריך ההחזרה לא יכול להיות לפני תאריך ההתחלה.", day: "יום אחד", days: "ימים", rate: "מחיר יומי", total: "השכרה", deposit: "פיקדון", due: "לתשלום", login: "יש להתחבר כדי לשלוח בקשה.", sending: "שולח…", success: "הבקשה התקבלה. ניצור איתך קשר בקרוב כדי לאשר את הרכב והפרטים.", failed: "לא הצלחנו לשלוח את הבקשה. כתבו לנו ב-WhatsApp או התקשרו — כל מה שמילאתם נשאר כאן.", season: "תוספת עונתית של {p}% ליולי–אוגוסט כבר כלולה במחיר ההשכרה: {s}", seasonPart: "תוספת עונתית של {p}% ליולי–אוגוסט כבר כלולה במחיר ההשכרה: {n} מתוך {d} לילות, {s}", queued: "הבקשה עדיין לא נשלחה — החיבור חלש. כתבו לנו ב-WhatsApp או התקשרו. אם תשאירו את הדף פתוח, הבקשה תישלח גם מעצמה כשהחיבור יחזור.", tooLong: "בקשה אחת יכולה לכלול עד 365 לילות. קצרו את התקופה או כתבו לנו ב-WhatsApp.", priceChanged: "המחיר התעדכן זה עתה. בדקו אותו ושלחו שוב.", recheck: "הפרטים השתנו בזמן השליחה. בדקו אותם ושלחו שוב.", errName: "הזינו שם (לפחות 2 אותיות).", errPhone: "הזינו מספר טלפון בספרות (לפחות 5).", errEmail: "בדקו את כתובת האימייל.", errPast: "התאריך הזה כבר עבר.", errLong: "הטקסט ארוך מדי, קצרו אותו.", unavailable: "הרכב הזה אינו זמין כרגע.", wayFee: "החזרה בעיר אחרת: {s}", wayAsk: "המחיר להחזרת הרכב בעיר אחרת נקבע בתיאום עם המשרד.", wayCheck: "בודקים את המחיר…", wayTell: "כתבו לנו גם ב-WhatsApp שתחזירו את הרכב בעיר אחרת — זה לא נרשם בבקשה.", wayCity: "עיר", errCity: "הזינו עיר (לפחות 2 אותיות)." },
    ar: { busy: "في هذه التواريخ يبدو الطراز محجوزاً — سنراجع طلبك على أي حال.", choose: "اختر تاريخي البداية والنهاية.", invalid: "لا يمكن أن يكون تاريخ الإرجاع قبل تاريخ البدء.", day: "يوم واحد", days: "أيام", rate: "السعر اليومي", total: "الإيجار", deposit: "الوديعة", due: "المبلغ المستحق", login: "سجّل الدخول لإرسال الطلب.", sending: "جارٍ الإرسال…", success: "تم استلام طلبك. سنتواصل معك قريبًا لتأكيد السيارة والتفاصيل.", failed: "تعذّر إرسال الطلب. راسلنا عبر واتساب أو اتصل بنا — كل ما كتبته ما زال هنا.", season: "الزيادة الموسمية {p}% لشهري يوليو وأغسطس محتسبة ضمن الإيجار: {s}", seasonPart: "الزيادة الموسمية {p}% لشهري يوليو وأغسطس محتسبة ضمن الإيجار: {n} من {d} ليلة، {s}", queued: "لم يُرسل الطلب بعد — الاتصال ضعيف. راسلنا عبر واتساب أو اتصل بنا. إذا أبقيت هذه الصفحة مفتوحة، فسيُرسل الطلب تلقائيًا أيضًا عند عودة الاتصال.", tooLong: "يغطي الطلب الواحد 365 ليلة كحد أقصى. قصّر المدة أو راسلنا عبر واتساب.", priceChanged: "تم تحديث السعر للتو. يرجى التحقق منه ثم الإرسال مرة أخرى.", recheck: "تغيّرت البيانات أثناء الإرسال. يرجى التحقق منها ثم الإرسال مرة أخرى.", errName: "اكتب اسمك (حرفان على الأقل).", errPhone: "اكتب رقم الهاتف بالأرقام (5 أرقام على الأقل).", errEmail: "تحقق من عنوان البريد الإلكتروني.", errPast: "هذا التاريخ قد مضى.", errLong: "النص طويل جدًا، يرجى اختصاره.", unavailable: "هذه السيارة غير متاحة حاليًا.", wayFee: "الإرجاع في مدينة أخرى: {s}", wayAsk: "يتم الاتفاق مع المكتب على رسوم إرجاع السيارة في مدينة أخرى.", wayCheck: "جارٍ التحقق من الرسوم…", wayTell: "راسلنا أيضًا عبر واتساب بأنك ستعيد السيارة في مدينة أخرى — لم يُسجَّل ذلك في الطلب.", wayCity: "المدينة", errCity: "اكتب اسم المدينة (حرفان على الأقل)." }
  };
  /* WhatsApp-ის წერილი გვერდის ენაზე. */
  var WA_TEXT = {
    ka: { hello: "გამარჯობა! მინდა მანქანის დაქირავება rentup.ge-დან.", car: "მანქანა", dates: "თარიღები", name: "სახელი", pickup: "აღების ადგილი", way: "სხვა ქალაქში დატოვება", wayAsk: "თანხა შესათანხმებელია" },
    en: { hello: "Hello! I'd like to rent a car from rentup.ge.", car: "Car", dates: "Dates", name: "Name", pickup: "Pickup", way: "Return in another city", wayAsk: "fee to be agreed" },
    ru: { hello: "Здравствуйте! Хочу арендовать автомобиль на rentup.ge.", car: "Автомобиль", dates: "Даты", name: "Имя", pickup: "Место получения", way: "Возврат в другом городе", wayAsk: "сумма по согласованию" },
    fa: { hello: "سلام! می‌خواهم از rentup.ge خودرو اجاره کنم.", car: "خودرو", dates: "تاریخ‌ها", name: "نام", pickup: "محل تحویل", way: "بازگرداندن در شهر دیگر", wayAsk: "هزینه با هماهنگی" },
    he: { hello: "שלום! אני רוצה לשכור רכב דרך rentup.ge.", car: "רכב", dates: "תאריכים", name: "שם", pickup: "מקום איסוף", way: "החזרה בעיר אחרת", wayAsk: "המחיר בתיאום" },
    ar: { hello: "مرحبًا! أود استئجار سيارة من rentup.ge.", car: "السيارة", dates: "التواريخ", name: "الاسم", pickup: "مكان الاستلام", way: "الإرجاع في مدينة أخرى", wayAsk: "الرسوم بالاتفاق" }
  };
  function n(v) { v = Number(v); return Number.isFinite(v) ? v : 0; }
  /* „1 დღე" ყველა ენას თავისი ფორმა აქვს; არაბულს ორისა და 11+-ისაც, ებრაულს ორისა. */
  function dayText(lang, days) {
    var t = TEXT[lang] || TEXT.en;
    if (days === 1) return t.day;
    if (lang === 'he' && days === 2) return 'יומיים';
    if (lang === 'ar') {
      if (days === 2) return 'يومان';
      var r = days % 100;
      if (r > 10) return days + ' يومًا';
      if (r < 3) return days + ' يوم';
    }
    return days + ' ' + t.days;
  }
  /* სპარსული (۰-۹) და არაბული (٠-٩) ციფრები 0-9-ად: გამქირავებლის პროგრამა
     ნომერს მხოლოდ ლათინური ციფრებით რეკავს. ტექსტის მიმართულების უხილავი
     ნიშნებიც (ნომრის კოპირებისას მოჰყვება) იშლება. */
  function cleanPhone(v) {
    return String(v || '').replace(/[\u06F0-\u06F9]/g, function (c) { return c.charCodeAt(0) - 0x06F0; })
      .replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x0660; })
      .replace(/[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g, '').trim();
  }
  /* დღეები UTC-ში: ლოკალური დროით თვლა შემოდგომის საათის გადაწევისას
     25-საათიან დღეს აჩენდა და ceil-ი ზედმეტ დღეს (და ზოგჯერ სხვა ტარიფის
     ზოლს) აბრუნებდა. */
  function utcDays(start, end) {
    var a = String(start).split('-'), b = String(end).split('-');
    if (a.length !== 3 || b.length !== 3) return 0;
    return Math.round((Date.UTC(+b[0], +b[1] - 1, +b[2]) -
      Date.UTC(+a[0], +a[1] - 1, +a[2])) / 86400000);
  }
  /* დღევანდელი თარიღი ლოკალურად: toISOString UTC-ს იძლევა და თბილისში
     00:00–04:00 შუალედში გუშინდელ დღეს უშვებდა მინიმუმად. */
  function todayLocal() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
      '-' + String(d.getDate()).padStart(2, '0');
  }
  function nextDay(ymd) {
    var a = String(ymd).split('-');
    return new Date(Date.UTC(+a[0], +a[1] - 1, +a[2] + 1)).toISOString().slice(0, 10);
  }
  function calc(root) {
    var start = root.querySelector('[name="start"]').value;
    var end = root.querySelector('[name="end"]').value;
    if (!start || !end) return null;
    var days = utcDays(start, end);
    if (days < 1) return { invalid: true };
    var rate = n(days >= 30 ? root.getAttribute("data-price-30") :
      (days >= 7 ? root.getAttribute("data-price-7-29") : root.getAttribute("data-price-1-6")));
    var deposit = n(root.dataset.deposit), rental = rate * days;
    return { start: start, end: end, days: days, rate: rate, deposit: deposit, rental: rental, due: rental + deposit };
  }
  function money(v) { return Math.round(v) + " ₾"; }
  /* სხვა ქალაქში დატოვების საფასური თეთრებიანიც შეიძლება იყოს: ნაჩვენები და ჩაწერილი ერთია. */
  function round2(v) { return Math.round(v * 100) / 100; }
  function exact(v) { v = round2(v); return (v % 1 ? v.toFixed(2) : v) + " ₾"; }
  function stripBidi(v) { return String(v || '').replace(/[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g, ''); }
  /* RTL გვერდზე „7–29" „29–7"-ად იხატება, „30+" — „+30"-ად: რიცხვებს უხილავი LRI…PDI
     ნიშნები სჭირდება, როგორც build.py-ს isolate_ranges-შია. LTR-ზე ტექსტი უცვლელია. */
  function ranges(s) {
    return document.documentElement.dir !== 'rtl' ? s :
      String(s).replace(/\d+(?:[.,:]\d+)*(?:[-–]\d+(?:[.,:]\d+)*)+%?|\d+\+/g, '\u2066$&\u2069');
  }
  /* „+150" RTL გვერდზე „150+"-ად იხატება — იგივე LRI…PDI, რაც ranges-შია. „₾" გარეთ რჩება:
     იმავე მხარეს უნდა იდგეს, სადაც ხაზის დანარჩენ თანხებთან. */
  function signed(v) {
    var s = '+' + exact(v);
    return document.documentElement.dir !== 'rtl' ? s : s.replace(/^\S+/, '\u2066$&\u2069');
  }
  function init(root) {
    var lang = root.dataset.lang || "en", t = TEXT[lang] || TEXT.en;
    var out = root.querySelector(".booking-summary"), button = root.querySelector('[type="submit"]'), wa=root.querySelector("[data-wa]");
    var inputs = root.querySelectorAll("input");
    var today = todayLocal();
    root.querySelector('[name="start"]').min = today;
    root.querySelector('[name="end"]').min = today;
    function draw(message) {
      if (message) { out.textContent = message; return null; }
      var x = calc(root);
      if (!x) { out.textContent = t.choose; return null; }
      if (x.invalid) { out.textContent = t.invalid; return null; }
      out.textContent = x.days + " " + t.days + " · " + t.rate + ": " + money(x.rate) + " · " + t.total + ": " + money(x.rental) + " · " + t.deposit + ": " + money(x.deposit) + " · " + t.due + ": " + money(x.due);
      return x;
    }
    inputs.forEach(function (el) { el.addEventListener("input", function () {
      if (el.name === "start") root.querySelector('[name="end"]').min = el.value || today;
      draw();
    }); });
    function context(){var x=draw(),fd=new FormData(root);if(!x||x.invalid)return null;return "Hello, I want to rent "+root.dataset.carName+" from "+x.start+" to "+x.end+" ("+x.days+" days), pickup at "+(fd.get("pickup")||"not specified")+", return at "+(fd.get("return_location")||fd.get("pickup")||"not specified")+". Travellers: "+(fd.get("travellers")||1)+". Estimated rental: "+money(x.rental)+". Page: "+location.href+(fd.get("notes")?". Notes: "+fd.get("notes"):"");}
    if(wa)wa.addEventListener("click",function(){var msg=context();if(!msg)return;var cfg=window.FH_CFG||{},num=String(cfg.whatsapp||"").replace(/\D/g,"");if(!num){out.textContent=t.failed;return;}window.RentUpAnalytics&&window.RentUpAnalytics.track("whatsapp_click",{source:"booking"});window.open("https://wa.me/"+num+"?text="+encodeURIComponent(msg),"_blank","noopener");});
    root.addEventListener("submit",function(e){var x=draw();if(!x||x.invalid){e.preventDefault();return;}root.querySelector('[name="page_url"]').value=location.href;});
    draw();
  }
  function boot() { document.querySelectorAll("[data-booking]").forEach(init); }
  function initInquiry(root) {
    var status=root.querySelector('.inquiry-status'), today=todayLocal();
    var lang=TEXT[root.dataset.lang]?root.dataset.lang:'en', t=TEXT[lang];
    var start=root.querySelector('[name="start"]'),end=root.querySelector('[name="end"]');
    var carOff=root.querySelector('[data-car-off]'),fail=root.querySelector('[data-inquiry-fail]'),failWa=root.querySelector('[data-fail-wa]');
    var wa=root.querySelector('[data-inquiry-wa]'),done=root.parentNode.querySelector('[data-booking-done]');
    start.min=today;end.min=today;start.addEventListener('input',function(){end.min=start.value||today;});

    /* ── WhatsApp: ნამდვილი ბმული და არა window.open ─────────────────────
       ჩაშენებულ ბრაუზერებში (Instagram, Facebook) window.open ჩუმად იბლოკება.
       ბმული თავიდანვე ცოცხალია და ფორმას მიჰყვება; whatsapp_click-ს
       analytics.js ნებისმიერ wa.me ბმულზე თავად წერს — აქ აღარ ვწერთ.
       `full` — ჩავარდნისა და წარმატების ბმული: სახელიც და ადგილიც. */
    function waHref(full, sent) {
      var w = WA_TEXT[lang], fd = new FormData(root), lines = [w.hello];
      function add(label, v) { v = String(v || '').trim(); if (v) lines.push(label + ': ' + v); }
      var s = String(fd.get('start') || ''), e = String(fd.get('end') || '');
      add(w.car, fd.get('requested_car'));
      /* \u200E: არაბულ წერილში თარიღის რიცხვები უკუღმა დალაგდებოდა. */
      if (validDate(s)) add(w.dates, '\u200E' + s + (validDate(e) ? ' – ' + e : '') + '\u200E');
      if (full) { add(w.name, fd.get('name')); add(w.pickup, fd.get('pickup')); }
      var x = sent || wayOf();
      if (x) lines.push(w.way + (x.city ? ': ' + x.city : '') + (x.checking ? '' : ' (' + (x.known ? '+' + exact(x.gel) : w.wayAsk) + ')'));
      return 'https://wa.me/' + String((window.FH_CFG || {}).whatsapp || '').replace(/\D/g, '') +
        '?text=' + encodeURIComponent(lines.join('\n'));
    }
    /* ── მანქანას სხვა ქალაქში ტოვებს ──────────────────────────────────
       null — ჩვეულებრივი მოთხოვნა: არც ტექსტი, არც ჩანაწერი არ იცვლება.
       sentWay: რაც გაიგზავნა — დასტური სწორედ ამას ამბობს, თუნდაც თანხა მერე შეიცვალოს. */
    var wayBox = root.querySelector('[data-oneway]'), wayNote = root.querySelector('[data-oneway-note]');
    var waySum = root.querySelector('[data-oneway-sum]'), wayLabel = root.querySelector('[data-dropoff-label]');
    var placeText = wayLabel ? wayLabel.textContent : '', lastWay = '', sentWay = null, lostWay = false;
    function wayOf() {
      var fd = new FormData(root);
      if (!wayBox || fd.get('oneway') !== '1') return null;
      var fee = oneWayFee();
      return { city: stripBidi(fd.get('dropoff')).trim().slice(0, 160), known: fee.known, gel: fee.gel, checking: !!fee.checking };
    }
    function wayFigure(x) { return !x ? '' : x.known ? String(x.gel) : x.checking ? '…' : '?'; }
    function wayText(x) { return x.known ? fill(t.wayFee, { s: signed(x.gel) }) : x.checking ? t.wayCheck : t.wayAsk; }
    /* თანხა არჩევანთანაც წერია: ფასის ხაზი ტელეფონზე ამ დროს ეკრანს ზემოთაა. */
    function drawWay(q) {
      if (!wayBox) return;
      if (wayOf()) askFees();   /* მხოლოდ აქ: ვინც სხვა ქალაქს არ ირჩევს, მისთვის ქსელი უცვლელია */
      var x = wayOf(), input = root.querySelector('[name="dropoff"]');
      lastWay = wayFigure(x);
      wayLabel.textContent = x ? t.wayCity : placeText;
      input.required = !!x;
      wayNote.textContent = x ? wayText(x) : '';
      wayNote.hidden = !x;
      waySum.textContent = !x || !x.known || !q || q.days > MAX_DAYS ? '' :
        wayText(x) + (q.rate > 0 ? ' · ' + t.due + ': ' + exact(q.due + x.gel) : '');
      waySum.hidden = !waySum.textContent;
    }
    function syncLinks() { wa.href = waHref(false); failWa.href = waHref(true); }
    root.addEventListener('input', function (ev) {
      syncLinks();
      /* ველი სწორდება — მისი შეცდომა აღარ მართალია. დაწყების შეცვლა
         „დაბრუნება ადრეა"-საც ხსნის. */
      var name = ev && ev.target && ev.target.name;
      if (name) clearError(name);
      if (name === 'oneway') { clearError('dropoff'); if (wayOf()) askFees(true); drawWay(lastQuote); syncLinks(); }
      if (name === 'start') clearError('end');
      /* რიგში ძველი ტექსტია: შესწორებული თავად არ გაიგზავნება. */
      if (status.textContent === t.queued) status.textContent = t.failed;
    });
    /* სხვა მანქანა სხვა მოთხოვნაა: წინას ჩავარდნა და შეცდომები მას არ ეხება. */
    var lastCar = null;
    document.addEventListener('fh:booking-car', function (ev) {
      var slug = String((ev.detail || {}).slug || '');
      if (lastCar !== null && slug !== lastCar) { hideFail(); status.textContent = ''; showErrors([]); }
      lastCar = slug;
      carOff.hidden = true;
      if (slug) fetchLive(slug);   /* თარიღების გარეშეც: დამალულია თუ არა */
      dropHidden();
      syncLinks();
    });
    /* პატრონის დამალული მანქანა არცერთი გვერდიდან არ იჯავშნება (რუკა,
       დამგეგმავი და მარშრუტები catalogue.js-ს არ ტვირთავს). მანქანა მოთხოვნიდან
       იხსნება და ეს ითქმის; ფორმა ზოგადი მოთხოვნისთვის რჩება. */
    function dropHidden() {
      var slug = root.querySelector('[name="car_slug"]').value;
      if (!hiddenCar(slug)) return false;
      root.querySelector('[name="car_slug"]').value = '';
      root.querySelector('[name="requested_car"]').value = '';
      root.querySelector('[data-booking-choice]').hidden = true;
      carOff.textContent = t.unavailable;
      carOff.hidden = false;
      /* რიგში მანქანიანი მოთხოვნაა, ფორმაში კი უკვე სხვა: თავად არ გაიგზავნება. */
      if (status.textContent === t.queued) status.textContent = t.failed;
      syncLinks();
      return true;
    }
    syncLinks();

    /* ── გაუგზავნელი მოთხოვნა ყოველთვის შემდეგი ნაბიჯით სრულდება ─────────
       ფორმა სავსე რჩება, ქვემოთ კი WhatsApp-ის (სახელით, მანქანით, თარიღებით)
       და ზარის ღილაკებია. */
    function showFail(text) {
      status.textContent = text;
      syncLinks();
      fail.hidden = false;
      wa.hidden = true;               /* იგივე ღილაკი ორჯერ არ გვინდა */
    }
    function hideFail() { fail.hidden = true; wa.hidden = false; }

    /* ── შემოწმება ველთან ────────────────────────────────────────────────
       იგივე ზღვრები, რაც firestore.rules-ის create წესშია: რასაც ის უარყოფს,
       აქ ითქმება, გაგზავნამდე და იმ ველთან, რომელიც გასასწორებელია. */
    function size(v) { return Array.from(v).length; }
    function check() {
      var fd = new FormData(root), bad = [];
      function v(k) { return String(fd.get(k) || '').trim(); }
      function err(k, key) { if (!bad.some(function (b) { return b[0] === k; })) bad.push([k, key]); }
      var s = v('start'), e = v('end'), phone = cleanPhone(v('phone')), email = v('email');
      if (!validDate(s)) err('start', 'choose'); else if (s < todayLocal()) err('start', 'errPast');
      if (!validDate(e)) err('end', 'choose');
      else if (validDate(s) && e < s) err('end', 'invalid');
      else if (validDate(s) && utcDays(s, e) > MAX_DAYS) err('end', 'tooLong');
      if (size(v('name')) < 2) err('name', 'errName'); else if (v('name').length > 120) err('name', 'errLong');
      if (phone.replace(/\D/g, '').length < 5 || phone.length > 32) err('phone', 'errPhone');
      if (email && (email.length > 160 || !/^[^\s@]+@[^\s@]+$/.test(email))) err('email', 'errEmail');
      if (v('pickup').length > 160) err('pickup', 'errLong');
      if (wayOf() && size(stripBidi(v('dropoff')).trim()) < 2) err('dropoff', 'errCity');
      if (v('dropoff').length > 160) err('dropoff', 'errLong');
      if (v('notes').length > 2000) err('notes', 'errLong');
      return bad;
    }
    function clearError(k) {
      var el = root.querySelector('[name="' + k + '"]'), box = root.querySelector('[data-err="' + k + '"]');
      if (box) box.textContent = '';
      if (el) el.removeAttribute('aria-invalid');
    }
    function showErrors(bad) {
      ['start', 'end', 'name', 'phone', 'email', 'pickup', 'dropoff', 'notes'].forEach(function (k) {
        var hit = bad.filter(function (b) { return b[0] === k; })[0];
        clearError(k);
        if (!hit) return;
        root.querySelector('[data-err="' + k + '"]').textContent = t[hit[1]];
        root.querySelector('[name="' + k + '"]').setAttribute('aria-invalid', 'true');
      });
      if (bad.length) root.querySelector('[name="' + bad[0][0] + '"]').focus();
    }

    /* ── ფასის შეფასება დიალოგში ────────────────────────────────────────
       ბენდები ზუსტად ისეთია, როგორიც გამქირავებლის პროგრამაშია:
       1+ / 7+ / 30+ ღამე. დღეები exclusive-ია (წაყვანის დღე არ ითვლება). */
    var quoteBox = root.querySelector('[data-quote]');
    /* ბოლო ფიგურა, რომელიც ეკრანზე დაიხატა — ის, რასაც კლიენტი ხედავს.
       გაგზავნისას სწორედ ამას ვადარებთ იმას, რასაც ჩავწერთ.

       ფიგურაში ფულთან ერთად მანქანა და თარიღებიც შედის: კლიენტმა გაგზავნა
       კონკრეტულ მანქანაზე და კონკრეტულ დღეებზე დააჭირა. თუ 3-წამიანი
       ლოდინისას მეორე, იმავე ფასის მანქანა ან იმავე ხანგრძლივობის სხვა
       პერიოდი აირჩია, ფასი არ შეცვლილა და მხოლოდ ფულის შედარება ჯავშანს
       იმ მანქანაზე ან დღეებზე დაწერდა, რომელზეც ღილაკი არავის დაუჭერია. */
    var lastQuote = null;
    function figureOf(q) { return [q.slug, q.start, q.end, q.rate, q.rental, q.deposit, q.due].join('|'); }
    function drawQuote() { var q = drawPrice(); drawWay(q); return q; }
    function drawPrice() {
      if (!quoteBox) return null;
      var q = quoteFor(root);
      lastQuote = q;
      if (!q) {
        quoteBox.textContent = validDate(start.value) && validDate(end.value) && end.value < start.value ? t.invalid : '';
        return null;
      }
      if (q.slug) fetchLive(q.slug); /* cached; redraws via fh:live-availability */
      /* წესები days <= 365-ს მოითხოვს. უფრო გრძელ შუალედს ფასი ეწერებოდა,
         გაგზავნა კი სამუდამოდ „ვერ გაიგზავნა"-ით სრულდებოდა — ამას კლიენტი
         ფორმის შევსებამდე უნდა გაიგოს. */
      if (q.days > MAX_DAYS) {
        quoteBox.textContent = dayText(lang, q.days) + ' · ' + t.tooLong;
        return q;
      }
      quoteBox.textContent = dayText(lang, q.days) +
        (q.rate ? ' · ' + t.rate + ': ' + money(q.rate) + ' · ' + t.total + ': ' + money(q.rental) +
          (q.deposit ? ' · ' + t.deposit + ': ' + money(q.deposit) : '') : '');
      /* სეზონური დანამატი უკვე ქირაშია — იმავე ხაზზე ვწერთ, რამდენია და
         რატომ, რომ ბაზისურ ტარიფსა და ჯამს შორის სხვაობა არ იკითხებოდეს
         შეცდომად. */
      if (q.seasonGel > 0 && t.season) {
        /* სრულად პიკურ შუალედზე ღამეების თვლა ზედმეტია („5-დან 5“) და
           ნაწილში ბრუნვაც ეშლება — ამიტომ ორი ცალკე ფრაზაა. */
        var st = (q.peakNights < q.days && t.seasonPart) ? t.seasonPart : t.season;
        quoteBox.textContent += ' · ' + fill(st, {
          p: q.seasonPercent, n: q.peakNights, d: q.days, s: money(q.seasonGel)
        });
      }
      if (q.slug && t.busy && busyFor(q.slug, q.start, q.end)) {
        quoteBox.textContent += ' · ⚠ ' + t.busy;
      }
      return q;
    }
    /* ახალგაზრდა მძღოლის დანამატი — არჩეული მანქანის კატეგორიის სტრიქონი Terms-იდან
       (მზა წინადადებას build წერს). მძღოლის ასაკი არ ვიცით, ამიტომ ეს მხოლოდ
       ინფორმაციაა და ჯამში არ შედის. უგვერდო მანქანის კატეგორია მის დოკუმენტშია. */
    var youngNote = root.querySelector('[data-young-note]');
    function drawYoung() {
      if (!youngNote) return;
      var cfg = window.FH_CFG || {}, slug = root.querySelector('[name="car_slug"]').value;
      var live = (LIVE_RES[slug] || {}).fleet;
      var cat = (cfg.carCats || {})[slug] || (live && (manual(live) || phoneLive(SETTINGS)) ? live.cat : '');
      var text = (slug && cat && (cfg.youngDriver || {})[cat]) || '';
      youngNote.textContent = ranges(text);
      youngNote.hidden = !text;
    }
    ['start', 'end'].forEach(function (n) {
      var el = root.querySelector('[name="' + n + '"]');
      if (el) el.addEventListener('input', drawQuote);
    });
    document.addEventListener('fh:booking-car', function () { drawYoung(); drawQuote(); });
    document.addEventListener('fh:live-availability', function () {
      /* გაგზავნისას ფორმას არ ვეხებით — თვითონ გაგზავნა ამოწმებს (იხ. ქვემოთ). */
      if (!root.dataset.sending) dropHidden();
      drawYoung();
      drawQuote();
    });
    /* catalogue.js-მა სია წაიკითხა: საფასური იმავე სიაშია (`_fees`). გაგზავნისას — თვითონ გაგზავნა ამოწმებს. */
    ['fh:fleet-hidden', 'fh:oneway-fee'].forEach(function (type) {
      document.addEventListener(type, function () {
        if (root.dataset.sending) return;
        drawWay(lastQuote); syncLinks();
      });
    });
    drawYoung();
    drawQuote();

    /* ── გაგზავნა ───────────────────────────────────────────────────────
       ერთი მისამართი: Firestore `bookings` — აქედან კითხულობს გამქირავებლის
       პროგრამა. Netlify Forms-ის ასლი წაიშალა: ის მისამართი 404-ს აბრუნებდა,
       no-cors კი ამ წარუმატებლობას მალავდა — „ლიდი არ იკარგება" ტყუილი იყო
       და მხოლოდ იმას ქმნიდა, რომ ჩავარდნა არავის ეტყობოდა.
       თუ Firebase არ ჩაიტვირთა (Google დაბლოკილია) ან საერთოდ არ არის,
       ესეც ჩავარდნაა და WhatsApp-ით სრულდება. */
    /* სერვერმა ჩანაწერი მიიღო და ფორმა ისევ იმ მოთხოვნას შეიცავს. */
    function succeed(late) {
      /* მონაცემები ფორმის დაცარიელებამდე იკითხება, იგზავნება კი პანელის მერე:
         analytics-ის შეცდომა უკვე მიღებულ მოთხოვნას „იგზავნება…"-ზე ტოვებდა. */
      var stats = window.RentUpAnalytics, params = {};
      try { if (stats) params = stats.bookingParams(root); } catch (e) { /* სტატისტიკა დადასტურებას არ აჩერებს */ }
      var fd = new FormData(root), href = waHref(true, sentWay);
      done.querySelector('[data-done-text]').textContent = t.success;
      done.querySelector('[data-done-car]').textContent = String(fd.get('requested_car') || '');
      done.querySelector('[data-done-dates]').textContent = fd.get('start') + ' – ' + fd.get('end');
      done.querySelector('[data-done-wa]').href = href;
      var doneWay = done.querySelector('[data-done-oneway]');
      if (doneWay) {
        /* წესებმა სრული ჩანაწერი არ მიიღო და მინიმალურში ქალაქის ადგილი არ არის:
           „ჩაწერილია" ტყუილი იქნებოდა — კლიენტს WhatsApp-ზე ვაგზავნით. */
        doneWay.textContent = !sentWay ? '' : lostWay ? t.wayTell : sentWay.city + ' · ' + wayText(sentWay);
        doneWay.hidden = !sentWay;
      }
      sentWay = null;
      status.textContent = t.success;
      hideFail();
      forgetRequest(root);   /* შემდეგი ფორმა ახალი ჯავშანია */
      root.reset();
      if (quoteBox) quoteBox.textContent = '';
      drawWay(null);
      syncLinks();
      /* ფორმის ადგილას — დადასტურების პანელი: ერთი პატარა სტრიქონი ღილაკის
         ქვეშ, დაცარიელებული ფორმის გვერდით, კლიენტს გამორჩებოდა. */
      root.hidden = true;
      done.hidden = false;
      done.scrollIntoView({ block: 'nearest' });
      done.focus();
      /* `late` — ჩავარდნა უკვე ჩაიწერა: ერთ მოთხოვნას ორი საწინააღმდეგო მოვლენა არ აქვს. */
      try { if (stats && !late) stats.track('booking_request', params); } catch (e) { /* იგივე */ }
    }
    /* გაუგზავნელობა analytics-ში ჩანს — პირადი მონაცემების გარეშე. */
    function failed(reason, text) {
      var fd = new FormData(root), days = quoteFor(root);
      showFail(text);
      try {
        if (window.RentUpAnalytics) window.RentUpAnalytics.track('booking_failed',
          { reason: reason, car: String(fd.get('car_slug') || ''), days: days ? days.days : 0 });
      } catch (e) { /* სტატისტიკა ტექსტს არ ცვლის */ }
    }
    /* ვადას (SUBMIT_TIMEOUT_MS) გადაცილებული ჩანაწერი რიგში რჩება. მისი ბედი ჩვენთვის მაინც
       საინტერესოა: დადასტურდა — კლიენტს ვეუბნებით, უარყოფილია — ისიც. */
    function watchQueued(id, pending) {
      /* დასტური (ან უარყოფა) იმ მოთხოვნას ეკუთვნის, რომელიც რიგში ჩადგა.
         თუ კლიენტმა ამასობაში ფორმა გადაწერა, ფორმაში უკვე სხვა, ჯერ
         გაუგზავნელი ტექსტია: მასზე „მიღებულია" (ან „ვერ გაიგზავნა") ტყუილი
         იქნებოდა, გასუფთავება კი მის ახალ ტექსტს წაშლიდა. ამიტომ ფორმასა და
         სტატუსს არ ვეხებით. ძველი მოთხოვნა სერვერზე მაინც მივიდა — ახალი
         დაჭერა ახალ ნომერს მიიღებს (თითი შეიცვალა). analytics-ს აქ არ
         ვაგზავნით: bookingParams ახლანდელ ფორმას კითხულობს და სხვა მოთხოვნის
         მონაცემებს ჩაწერდა. */
      function sameRequest() {
        return root.dataset.requestId === id && root.dataset.requestFp === fingerprintOf(root);
      }
      pending.then(function (how) {
        delete QUEUED[id];
        if (sameRequest()) { lostWay = how === 'least'; succeed(true); }
      }, function () {
        delete QUEUED[id];
        if (sameRequest()) showFail(t.failed);
      });
    }
    /* „თავად გაიგზავნება" მხოლოდ მაშინ არის მართალი, როცა ჩანაწერი Firestore-ის
       რიგშია. SDK ან შესვლა ჯერ არ დასრულებულა — შეიძლება აღარც დასრულდეს. */
    function lateText(id) { return PHASE[id] === 'write' ? t.queued : t.failed; }
    var sending = false;
    root.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (sending) return;           /* ორმაგი დაჭერა */
      root.querySelector('[name="page_url"]').value = location.href;
      hideFail();
      status.textContent = '';
      var bad = check();
      showErrors(bad);
      if (bad.length) return;
      /* ხაფანგი: ხილული ადამიანისთვის ეს ველი არ არსებობს. შევსებულია —
         არაფერს ვწერთ, მაგრამ არც ვიტყუებით: თუ ეს მაინც ადამიანია,
         WhatsApp და ტელეფონი წინ აქვს. */
      if (String(new FormData(root).get('rq_ref7') || '')) { failed('invalid', t.failed); return; }
      var button = root.querySelector('[type="submit"]');
      /* ჩანაწერი უკვე რიგშია (წინა დაჭერის ვადა გავიდა). ახალი ლოდინი
         არაფერს შეცვლის: პასუხი იგივეა, და მეორე ჩანაწერს რიგში არ ვსვამთ. */
      var pendingId = requestIdFor(root);
      if (QUEUED[pendingId] && SENT[pendingId]) { showFail(lateText(pendingId)); return; }
      sending = true;
      root.dataset.sending = '1';    /* bootDialog → open: ფორმას ამ დროს არ ვცვლით */
      /* გაგზავნისას ველები იკეტება: პანელზე ზუსტად ის უნდა ეწეროს, რაც გაიგზავნა. */
      var grid = root.querySelector('.inquiry-grid');
      if (grid) grid.inert = true;
      if (button) button.disabled = true;
      status.textContent = t.sending;
      var cloud = false, text = t.failed, rid = '', why = '';
      /* ერთი ვადა მთელ გაგზავნაზე — ცოცხალი ფასის ლოდინის ჩათვლით. */
      var late = deadline(SUBMIT_TIMEOUT_MS);
      /* ფასს აქ ვწერთ ჯავშანში, ამიტომ ის ახლანდელი უნდა იყოს. drawQuote
         ჩაშენებულ ფასს (deploy-ის დღისას) კითხულობს და ცოცხალ მოთხოვნას
         მხოლოდ ამის მერე იწყებს — ვინც ფორმას სწრაფად ავსებს, იმას ისევ
         ძველი ფასი ეწერებოდა. ამიტომ ცოცხალს ვუცდით (მაქსიმუმ LIVE_WAIT_MS),
         მერე კვლავ ვითვლით: fetchLive FH_CFG.cars-ში თავისი ფასი უკვე ჩაწერა.

         მაგრამ კლიენტმა ფასი ეკრანზე ნახა და ღილაკი იმ ფასზე, იმ მანქანაზე
         და იმ თარიღებზე დააჭირა. თუ ახალი გათვლა სხვა ფიგურას იძლევა
         (ფასი, მანქანა ან დღეები — იხ. figureOf), ჯავშანს არ ვწერთ: ახალს
         ეკრანზე ვხატავთ, მიზეზს ვწერთ და ღილაკს ვხსნით — მეორე დაჭერა უკვე ნანახზე
         იქნება. უჩუმრად ჩანაცვლებული ფასი ან მანქანა ორივე ძველ ხარვეზზე
         უარესია. ფიგურა უცვლელია (ჩვეულებრივი შემთხვევა: catalogue.js ცოცხალ
         ფასს ჩვენამდე ჩადებს) — იგზავნება ერთი დაჭერით. თუ ლოდინისას თარიღები
         გაუქმდა და გათვლა აღარ არსებობს, ესეც შეცვლილი ფიგურაა.

         priceSource ჩანაწერში ამბობს, საიდან არის ფასი:
           'live'  — ამ გაგზავნისას ცოცხალი დოკუმენტიდან აღებული ფასი: ახალი
                     (72 საათის ფანჯარაში) და სრული — დღიური ფასიც და
                     დეპოზიტიც თვითონ მას ეკუთვნის (იხ. fetchLive);
           'built' — ჩაშენებული ფასი: deploy-ის დღისა, ან ისეთი, რომელიც
                     catalogue.js-მა გვერდის გახსნისას ჩადო (წუთებისა) —
                     ამ გაგზავნისას დადასტურებული არ არის; ასევეა ნაწილობრივი
                     ცოცხალი დოკუმენტი, რომელსაც ფასის ან დეპოზიტის ნაწილი
                     აკლია და ეს ნაწილი ჩაშენებულიდან შეივსო;
           'none'  — ფასი საერთოდ არ იყო (კატალოგის მანქანა, რომლის
                     დოკუმენტი 72 საათზე ძველია და ჩაშენებული ფასი არ აქვს).
                     ჩანაწერში 0 ₾ ეწერება და 'built' ტყუილი იქნებოდა:
                     გამქირავებელი ხედავს, რომ ფასი არავის უნახავს და
                     მოთხოვნაზე პასუხისას თავად ასახელებს.
         ეტიკეტი იმავე სინქრონულ წუთში იკითხება, როცა ფიგურა — LIVE_RES-იდან
         და არა ლოდინის შედეგიდან: ტაიმერი და პასუხი ერთ ტიკში რომ დაემთხვეს,
         ან ლოდინისას მანქანა შეიცვალოს, ეტიკეტი მაინც იმ ფასს აღწერს,
         რომელიც ნამდვილად იწერება. */
      var held = '', wayHeld = false;
      var shown = lastQuote, shownWay = lastWay;
      sentWay = null; lostWay = false;
      var feeAgain = wayOf() ? recheckFee() : null;
      liveWithin(String(new FormData(root).get('car_slug') || ''), LIVE_WAIT_MS)
        .then(function () { return feeAgain; })
        .then(function () { return wayOf() && wayOf().checking ? feesWait : null; })
        .then(function () {
          /* მოთხოვნა ჯერ არ გადაგვიცია: დამალულ მანქანას აქ ვხსნით და მეორე
             დაჭერას ველოდებით. ამის მერე მოსული პასუხი გაგზავნილს არ ცვლის. */
          if (dropHidden()) { drawYoung(); drawQuote(); held = t.recheck; return null; }
          var q = drawQuote();
          if (shown && (!q || figureOf(shown) !== figureOf(q))) {
            held = (q && (shown.rate !== q.rate || shown.rental !== q.rental || shown.deposit !== q.deposit))
              ? t.priceChanged : t.recheck;
            return null;
          }
          /* საფასურსაც იგივე წესი აქვს: რაც კლიენტს არ უნახავს, არ იწერება. */
          var way = wayOf();
          if (wayFigure(way) !== shownWay) { held = way && way.known ? t.priceChanged : t.recheck; wayHeld = true; return null; }
          sentWay = way;
          if (q) {
            var res = LIVE_RES[q.slug];
            q.priceSource = (res && res.priced) ? 'live' : (q.rate > 0 ? 'built' : 'none');
          }
          /* ოფლაინში Firestore SDK ჩაწერას რიგში სვამს და არც ჩავარდება, არც
             დასრულდება — ღილაკი სამუდამოდ „იგზავნება…"-ზე რჩებოდა. ამიტომ
             ვადას ვუწესებთ. ვადის გასვლა ჩავარდნას არ ნიშნავს: ჩანაწერი
             SDK-ს რიგში რჩება და კავშირის აღდგენისას თავად მიდის (id
             მუდმივია, ამიტომ დუბლი არ იქმნება) — ქვემოთ სწორედ ამას ვეუბნებით
             კლიენტს, და არა „ვერ გაიგზავნა"-ს. */
          rid = requestIdFor(root);
          return Promise.race([sendToCloud(root, q, rid, way), late.promise])
            .then(function (how) { cloud = true; lostWay = how === 'least'; });
        })
        .catch(function (err) {
          console.warn('[booking] cloud:', err && (err.code || err.message));
          /* ვადა გავიდა, მაგრამ ჩანაწერი ჯერ არც მიღებულა და არც უარყოფილა:
             ის რიგშია. */
          why = reasonOf(err, PHASE[rid]);
          if (err && err.code === 'timeout' && rid && SENT[rid]) {
            text = lateText(rid);
            QUEUED[rid] = 1;
            watchQueued(rid, SENT[rid]);
          }
        })
        .then(function () {
          /* წარმატება მხოლოდ მაშინ ითქმის, როცა ჩანაწერი მართლა დაიწერა.
             აქამდე ორივე გზის ჩავარდნისას მაინც „მიღებულია" ეწერებოდა და
             ფორმა იშლებოდა — კლიენტი დაჯავშნილი ეგონა, მოთხოვნა კი არსად
             იყო. „რიგშია" წარმატება არ არის: ფორმა სავსე რჩება, ტექსტი კი
             ამბობს, რომ გვერდი ღია უნდა დარჩეს. */
          if (held) {
            status.textContent = held;
            syncLinks();   /* ბმული იმავეს ამბობს, რასაც ეკრანი */
            var at = wayHeld ? wayBox : quoteBox;
            if (at && at.scrollIntoView) at.scrollIntoView({ block: 'center' });
            return;
          }
          if (cloud) { succeed(); return; }
          failed(why, text);
        })
        .catch(function (e) { console.warn('[booking]', e && e.message); if (!cloud) showFail(t.failed); })
        .then(function () { late.stop(); sending = false; delete root.dataset.sending; if (grid) grid.inert = false; if (button) button.disabled = false; });
    });
  }

  /* ── სეზონური კოეფიციენტი ────────────────────────────────────────────
     FAQ-შია გამოცხადებული, ფასის ხაზში კი აქამდე არსად ჩანდა:
     აგვისტოს ჯავშანს ~15%-ით ნაკლები ეწერა, ვიდრე ფილიალში იხდიდა.
     კონფიგურაცია არასავალდებულოა — ძველ, ქეშირებულ გვერდზე window.FH_CFG
     ამ ველების გარეშე მოვა და ყველაფერი ისე მუშაობს, როგორც აქამდე. */
  function fill(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, function (m, k) {
      return (vars[k] === undefined || vars[k] === null) ? m : String(vars[k]);
    });
  }
  function seasonCfg() {
    var s = (window.FH_CFG || {}).season;
    if (!s || !s.peakMonths || !s.peakMonths.length) return null;
    var pct = Number(s.peakPercent);
    if (!(pct > 0)) return null;
    return { months: s.peakMonths, percent: pct };
  }
  /* პიკურ თვეებში მოხვედრილი ღამეების რაოდენობა. ღამეს ითვლის დაწყების
     თარიღი (დაბრუნების დღე exclusive-ია, ისევე როგორც utcDays-ში), ამიტომ
     28 ივნისი → 3 ივლისი სწორად იძლევა ივლისში 2 ღამეს. UTC-ში ითვლება,
     რომ საათის გადაწევამ დღე არ დაკარგოს. */
  function peakNights(start, end, months) {
    var a = String(start).split('-'), b = String(end).split('-');
    if (a.length !== 3 || b.length !== 3) return 0;
    var t = Date.UTC(+a[0], +a[1] - 1, +a[2]), e = Date.UTC(+b[0], +b[1] - 1, +b[2]);
    if (!isFinite(t) || !isFinite(e) || !(e > t)) return 0;
    /* აშკარად შეცდომით აკრეფილ თარიღზე (ათწლეულები) ციკლს არ ვუშვებთ. */
    if ((e - t) / 86400000 > 3660) return 0;
    var count = 0;
    for (; t < e; t += 86400000) {
      if (months.indexOf(new Date(t).getUTCMonth() + 1) >= 0) count++;
    }
    return count;
  }

  /* დღეების დათვლა და ტარიფის ბენდი — იგივე წესი, რაც პროგრამაშია. */
  function quoteFor(root) {
    var fd = new FormData(root);
    return quote(String(fd.get('car_slug') || ''), String(fd.get('start') || ''), String(fd.get('end') || ''));
  }
  /* თვითონ გათვლა, ფორმის გარეშე: დიალოგიც და აგენტის გვერდიც (agent.js) აქედან ითვლის. */
  function quote(slug, start, end) {
    if (!validDate(start) || !validDate(end)) return null;
    var days = utcDays(start, end);
    if (days < 0) return null;
    /* იმავე დღეს დაბრუნება ერთი სრული დღეა, ერთდღიანი ტარიფით. */
    var last = days ? end : nextDay(start);
    days = days || 1;
    expireLive(slug);
    var c = ((window.FH_CFG || {}).cars || {})[slug];
    if (!c) return { days: days, slug: slug, start: start, end: end, rate: 0, rental: 0, deposit: 0, due: 0, peakNights: 0, seasonPercent: 0, seasonGel: 0 };
    /* ზოლების ჯაჭვი დაცვით: p1 -> p7 -> p30. თუ რომელიმე ზოლი აკლია
       (ხელით შევსებული YAML, ან ღრუბლიდან მოსული ნაკლული დოკუმენტი),
       ფასი წინა ზოლზე ბრუნდება. აქამდე c.p30-ის უქონლობა NaN-ს იძლეოდა
       და ეს NaN ჯავშანშივე იწერებოდა. */
    var b1 = Number(c.p1) || 0;
    var b7 = Number(c.p7) || b1;
    var b30 = Number(c.p30) || b7;
    var rate = days >= 30 ? b30 : (days >= 7 ? b7 : b1);
    var rental = Math.round(rate * days), deposit = Number(c.dep) || 0;
    /* სეზონი მხოლოდ იმ ღამეებზე ერიცხება, რომლებიც პიკურ თვეშია —
       ნაწილობრივ გადამკვეთ შუალედს მთლიან ჯავშანზე არ ვამძიმებთ. */
    var sc = seasonCfg(), peak = 0, pct = 0, seasonGel = 0;
    if (sc && rate > 0) {
      peak = peakNights(start, last, sc.months);
      if (peak > 0) { pct = sc.percent; seasonGel = Math.round(rate * peak * pct / 100); }
    }
    rental += seasonGel;
    return { days: days, slug: slug, start: start, end: end, rate: rate, rental: rental, deposit: deposit, due: rental + deposit, peakNights: peak, seasonPercent: pct, seasonGel: seasonGel };
  }

  /* ── ერთი ჯავშანი — ერთი ნომერი ──────────────────────────────────────
     ჩავარდნის მერე ფორმა სავსე რჩება და კლიენტი ხელახლა აჭერს. თუ სერვერმა
     პირველი ჩანაწერი მართლა მიიღო და მხოლოდ პასუხი დაიკარგა, მეორე დაჭერა
     ახალ ჯავშანს არ უნდა ქმნიდეს — გამქირავებელი ერთსა და იმავე კლიენტს ორ
     მანქანას დაუჯავშნიდა. ამიტომ ჯავშნის დოკუმენტის სახელი კლიენტზე
     იქმნება და ყოველ ცდაზე იგივეა.

     ნომერი ფორმის `dataset`-შია: ფორმა გვერდის სიცოცხლის განმავლობაში ერთია
     და ერთი მოთხოვნის სავსე მდგომარეობასაც ის ინახავს; ცალკე ცვლადი ან
     sessionStorage მეორე ფორმას (ან დაბლოკილ საცავს) უნდა ითვალისწინებდეს.
     გვერდის გადატვირთვა ნომერს კარგავს — ეს მისაღებია, რადგან გადატვირთვაზე
     ფორმაც ცარიელდება. `bookings` წესებში ცალკე ველი ამისთვის არ არსებობს
     (hasOnly), ამიტომ ნომერი დოკუმენტის id-ია და არა ველი.

     თითი: ფორმის შიგთავსი. თუ კლიენტმა ჩავარდნის მერე თარიღი ან ტელეფონი
     შეცვალა, ეს უკვე სხვა მოთხოვნაა — ძველ ნომერზე გაგზავნა მას ძველ
     ჩანაწერს დაუბრუნებდა და ახალი ტექსტი უჩუმრად დაიკარგებოდა. */
  var SUBMIT_TIMEOUT_MS = 15000;
  /* წესებში days <= 365 და carSlug/carName ზომები: კლიენტი ამ ზღვრებს
     წინასწარ ამოწმებს, რომ გაგზავნა წესებთან სამუდამოდ არ დაეჯახოს. */
  var MAX_DAYS = 365, MAX_SLUG = 80, MAX_CAR_NAME = 120;
  /* QUEUED: ვადა გავიდა, მაგრამ SENT-ში მდგარი ჩანაწერი ჯერ არც მიღებულა,
     არც უარყოფილა — ის SDK-ს რიგშია. */
  /* LEAST: სერვერზე შეიძლება მხოლოდ მინიმალური ჩანაწერი იდოს — სხვა ქალაქი მასში არ წერია. */
  /* PHASE: სად გაჩერდა გაგზავნა — 'sdk' (Firebase ვერ ჩაიტვირთა), 'auth', 'write'. */
  var SENT = {}, RETRY = {}, QUEUED = {}, PHASE = {}, LEAST = {};
  function newRequestId() {
    var abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    var out = '', bytes = null, c = window.crypto;
    if (c && typeof c.getRandomValues === 'function') {
      bytes = c.getRandomValues(new Uint8Array(20));
    }
    for (var i = 0; i < 20; i++) {
      out += abc.charAt((bytes ? bytes[i] : Math.floor(Math.random() * 256)) % abc.length);
    }
    return out;
  }
  function fingerprintOf(root) {
    var parts = [];
    /* page_url მოთხოვნის შიგთავსი არ არის: რუკაზე #-ის ცვლილება ხელახალ
       გაგზავნას ახალ ნომერს (და დუბლს) მისცემდა. */
    new FormData(root).forEach(function (v, k) { if (k !== 'page_url') parts.push(k + '=' + v); });
    return parts.join('&');
  }
  function requestIdFor(root) {
    var fp = fingerprintOf(root);
    if (!root.dataset.requestId || root.dataset.requestFp !== fp) {
      root.dataset.requestId = newRequestId();
      root.dataset.requestFp = fp;
    }
    return root.dataset.requestId;
  }
  function forgetRequest(root) {
    var id = root.dataset.requestId;
    if (id) { delete SENT[id]; delete RETRY[id]; delete QUEUED[id]; delete PHASE[id]; delete LEAST[id]; }
    delete root.dataset.requestId;
    delete root.dataset.requestFp;
  }
  function deadline(ms) {
    var timer, promise = new Promise(function (_ok, reject) {
      timer = setTimeout(function () { var e = new Error('timeout'); e.code = 'timeout'; reject(e); }, ms);
    });
    promise.catch(function () {});   /* ვადა შეიძლება race-ის გარეთაც გავიდეს */
    return { promise: promise, stop: function () { clearTimeout(timer); } };
  }
  /* booking_failed-ის მიზეზი: 'blocked' — Firebase საერთოდ ვერ ჩაიტვირთა. */
  function reasonOf(err, phase) {
    var code = String((err && err.code) || '');
    if (phase === 'sdk') return 'blocked';
    if (code === 'timeout') return 'timeout';
    if (code === 'invalid-argument') return 'invalid';
    if (code === 'permission-denied' || (/^auth\//.test(code) && !/network|timeout|internal/.test(code))) return 'denied';
    return 'network';
  }

  /* ოფისის ხაზი შენიშვნაში, ყოველთვის ქართულად: ტელეფონის აპი ახალ ველებს ვერ ხედავს და
     გადასახდელი ქირაზე მეტი აუხსნელად გამოჩნდებოდა. `head` — აგენტის ხაზი (ის პირველია).
     წესის ზღვარი 2000-ია: იჭრება მხოლოდ კლიენტის ტექსტი. */
  function oneWayNotes(head, way, note) {
    var line = (head ? head + '\n' : '') + 'სხვა ქალაქში დატოვება: ' + way.city + ' — ' + (way.known ? '+' + exact(way.gel) : 'თანხა შესათანხმებელია');
    note = String(note || '').trim();
    return note ? (line + '\n' + note).slice(0, 2000).replace(/[\uD800-\uDBFF]$/, '') : line;
  }
  /* ჯავშნის დოკუმენტი — სუფთა ფუნქცია: წესების ემულატორიც სწორედ ამას ამოწმებს
     (scripts/agent_batch_emulator_test.mjs). `fd` — get(ველი); by — { uid, created, lang, pageUrl }. */
  function documentOf(fd, q, way, by) {
    /* მანქანის გარეშე გახსნილი დიალოგიც იწერება — მოდელს გამქირავებელი
       ირჩევს პროგრამაში. დაკარგული მოთხოვნა უარესია, ვიდრე არასრული. */
    var slug = String(fd.get('car_slug') || '') || 'any';
    /* წესები carSlug-ს 80 სიმბოლოთი ზღუდავს. ამაზე გრძელი მნიშვნელობა
       სამუდამოდ უარყოფილი იქნებოდა და მოთხოვნა დაიკარგებოდა; 'any'-ით კი
       იგზავნება და მოდელს (carName-ით) პატრონი ისედაც ხედავს. */
    if (slug.length > MAX_SLUG) slug = 'any';
    var doc = {
      uid: by.uid,
      carSlug: slug,
      carName: String(fd.get('requested_car') || '').slice(0, MAX_CAR_NAME),
      start: String(fd.get('start') || ''),
      end: String(fd.get('end') || ''),
      days: q ? q.days : 1,
      drivers: 1,
      dailyRateGel: q ? q.rate : 0,
      rentalGel: q ? q.rental : 0,
      depositGel: q ? q.deposit : 0,
      paymentDueGel: q ? q.due : 0,
      priceSource: (q && (q.priceSource === 'live' || q.priceSource === 'built')) ? q.priceSource : 'none',
      currency: 'GEL',
      status: 'pending',
      paymentStatus: 'required',
      created: by.created,
      name: String(fd.get('name') || '').trim().slice(0, 120),
      phone: cleanPhone(fd.get('phone')).slice(0, 32),
      email: String(fd.get('email') || '').slice(0, 160),
      pickup: String(fd.get('pickup') || '').slice(0, 160),
      dropoff: String(fd.get('return_location') || fd.get('dropoff') || '').slice(0, 160),
      withDriver: fd.get('with_driver') ? true : false,
      notes: String(fd.get('notes') || '').slice(0, 2000),
      lang: by.lang,
      source: 'site',
      pageUrl: String(by.pageUrl).slice(0, 400)
    };
    /* მხოლოდ მაშინ, როცა კლიენტმა სხვა ქალაქი აირჩია. თანხა ქირის ნაწილი არ არის. */
    if (way) {
      doc.dropoff = way.city;
      doc.oneWay = true;
      doc.notes = oneWayNotes('', way, doc.notes);
      if (way.known) {
        doc.oneWayGel = way.gel;
        /* ფასის გარეშე მანქანაზე ჯამში მარტო საფასური დარჩებოდა და ქირის ფასად წაიკითხებოდა. */
        if (doc.rentalGel > 0) doc.paymentDueGel = round2(doc.paymentDueGel + way.gel);
      }
    }
    return doc;
  }
  function leastOf(doc) {
    /* მხოლოდ ის, რასაც create წესი ითხოვს (hasAll + created), და ენა. თუ წესები
       სრულ ჩანაწერს უარყოფს — მაგალითად საიტს ახალი ველი აქვს, წესებს კი
       ჯერ არა (ასე იკარგებოდა ყველა ჯავშანი 18 ოქტომბრიდან 26 დეკემბრამდე) —
       სახელი, ტელეფონი, მანქანა და თარიღები მაინც მიდის. */
    var least = {};
    ['uid', 'carSlug', 'start', 'end', 'days', 'name', 'phone', 'status', 'paymentStatus', 'created']
      .forEach(function (k) { least[k] = doc[k]; });
    /* ენა სავალდებულო არ არის, მაგრამ პატრონს უთხრის, რომელ ქვეყანაში რეკავს;
       წესები მხოლოდ ჩვენს ექვს ენას იღებს. */
    if (TEXT[doc.lang]) least.lang = doc.lang;
    return least;
  }

  function sendToCloud(root, q, requestId, way) {
    /* იგივე ნომრის ჩაწერა უკვე გზაშია (ან დასრულდა) — ახალს არ ვაგზავნით,
       იმავეს ვუცდით. ოფლაინში ჩაწერა SDK-ს რიგშია და მეორე დაჭერამ მეორე
       ასლი რიგში არ უნდა ჩადოს. */
    if (SENT[requestId]) return SENT[requestId];
    var fd = new FormData(root);
    PHASE[requestId] = 'sdk';
    var load = window.FH && typeof window.FH.firebase === 'function'
      ? window.FH.firebase() : Promise.reject(new Error('no firebase'));
    var p = load.then(function (fb) {
      /* auth.js იმპორტის შეცდომას თავად იჭერს და ცარიელ ობიექტს აბრუნებს —
         ესეც „Firebase ვერ ჩაიტვირთა"-ა (PHASE 'sdk'), და არა ქსელის შეცდომა. */
      if (!fb || !fb.auth || !fb.db) throw new Error('firebase did not load');
      PHASE[requestId] = 'auth';
      var M = fb.M, db = fb.db, auth = fb.auth;
      var signed = auth.currentUser
        ? Promise.resolve(auth.currentUser)
        : M.auth.signInAnonymously(auth).then(function (c) { return c.user; });
      return signed.then(function (user) {
        PHASE[requestId] = 'write';
        var doc = documentOf(fd, q, way, { uid: user.uid, created: M.db.serverTimestamp(), lang: root.dataset.lang || 'en', pageUrl: location.href });
        var ref = M.db.doc(db, 'bookings', requestId);
        var least = leastOf(doc);
        /* არის თუ არა ეს ჯავშანი უკვე სერვერზე? მხოლოდ სერვერიდან წაკითხული
           ადასტურებს: `fromCache` ჩვენსავე რიგში მდგარი ჩანაწერია. წესები
           არარსებული დოკუმენტის წაკითხვას კრძალავს, ამიტომ უარყოფა „არა"-ა;
           ქსელის შეცდომა — „არ ვიცით". */
        function exists() {
          return M.db.getDoc(ref).then(function (snap) {
            if (!snap.exists()) return 'no';
            return snap.metadata && snap.metadata.fromCache === false ? 'yes' : 'unknown';
          }, function (e) {
            return e && (e.code === 'permission-denied' || e.code === 'not-found') ? 'no' : 'unknown';
          });
        }
        /* უარყოფა ორ რამეს ნიშნავს: ან ჩანაწერი უკვე არსებობს (კლიენტს
           განახლება ეკრძალება; SDK დაკარგული დასტურის მერე თავადაც იმეორებს),
           ან წესებმა შიგთავსი არ მიიღო — მაშინ ერთხელ, იმავე ნომრით,
           მინიმალურს ვცდით. „არ ვიცით" წარმატებად მხოლოდ მაშინ ითვლება, თუ
           წინა ცდა სერვერამდე შეიძლებოდა მისულიყო (RETRY). */
        function ok() { return LEAST[requestId] ? 'least' : null; }
        function write(data, last) {
          if (last) LEAST[requestId] = 1;
          return M.db.setDoc(ref, data).then(ok, function (e) {
            if (!(e && e.code === 'permission-denied')) throw e;
            return exists().then(function (a) {
              if (a === 'yes' || (a === 'unknown' && RETRY[requestId])) return ok();
              if (last) throw e;
              return write(least, true);
            });
          });
        }
        if (!RETRY[requestId]) return write(doc, false);
        return exists().then(function (a) { return a === 'yes' ? ok() : write(doc, false); });
      });
    });
    SENT[requestId] = p;
    /* RETRY მხოლოდ ისეთი ჩავარდნის მერე ინიშნება, რომელშიც ჩანაწერი
       სერვერამდე შეიძლებოდა მისულიყო (ქსელი, ვადა). წესების უარყოფა („permission-
       denied") ჩანაწერის არარსებობას ნიშნავს — მის მერე ხელახლა სცადებს
       ჩვეულებრივი ჩაწერა, და უარყოფა კვლავ ჩავარდნად ითვლება. */
    p.catch(function (e) {
      delete SENT[requestId];
      if (!(e && e.code === 'permission-denied')) RETRY[requestId] = 1;
    });
    return p;
  }

  /* ── ცოცხალი ფასები და კალენდარი ─────────────────────────────────────
     გამქირავებლის პროგრამა Firestore-ში აქვეყნებს fleet/{slug}-ს (ფასები) და
     availability/{slug}-ს (თავისუფალი ერთეულები დღეების მიხედვით). ორივე
     საჯაროდ იკითხება, ამიტომ არც SDK სჭირდება და არც შესვლა — ერთი fetch.

     ნდობის ფანჯარა 72 საათია — კალენდარზეც და ფასზეც, და catalogue.js-ის
     *ფასის* ფანჯარაც იგივეა (ბარათისა კი — 30 დღე, იხ. იქ: ბარათი ვიტრინაა,
     ფასი ფულია, ისინი სხვადასხვა რისკია). ადრე ფასის ფანჯრები
     ერთმანეთს ეწინააღმდეგებოდა: catalogue.js FH_CFG.cars-ში 30 დღის ფასს
     წერდა, ამ ფაილში კი 48 საათზე ძველს უარვყოფდით — ანუ რასაც აქ არ
     ვენდობით, იმავე ფორმაში მაინც ვხედავდით. ტელეფონი შეიძლება
     უსიგნალოდ იყოს დღეები, და კვირისწინანდელი კალენდარი, რომელიც თავისუფალ
     მანქანას მალავს, უარესია, ვიდრე არავითარი; 72 საათი კი უქმეებსაც
     გადაიტანს. ძველი მონაცემი უბრალოდ უგულებელყოფილია და გვერდი ისე
     იქცევა, როგორც აქამდე — ჩაშენებული ფასებით, გაფრთხილების გარეშე. */
  var LIVE = {}, LIVE_RES = {}, TRUST_MS = 72 * 3600 * 1000, CARD_MS = 30 * 24 * 3600 * 1000;
  function fsValue(v){
    if (!v || typeof v !== 'object') return v;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('stringValue' in v) return v.stringValue;
    if ('timestampValue' in v) return v.timestampValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('arrayValue' in v) return ((v.arrayValue||{}).values || []).map(fsValue);
    if ('mapValue' in v) return fsDoc(v.mapValue && v.mapValue.fields ? v.mapValue : { fields: {} });
    return null;
  }
  function fsDoc(json){
    if (!json || !json.fields) return null;
    var out = {};
    Object.keys(json.fields).forEach(function(k){ out[k] = fsValue(json.fields[k]); });
    return out;
  }
  /* ერთადერთი ადგილი, სადაც ვწყვეტთ, ვიყენებთ თუ არა დოკუმენტს — ფასისთვისაც
     და კალენდრისთვისაც. `retired` გაყიდული მანქანის საფლავის ქვაა: ძველი
     ფასი და `free` მასზე რჩება, updatedAt ახალია, ამიტომ სიახლე მას ვერ
     დაიჭერს. ასეთი დოკუმენტი არარსებულია: ჩაშენებული ფასი უცვლელი რჩება,
     კალენდარი კი არაფერს ამბობს. */
  /* პატრონის ხელი: admin/fleet.html webAt-სა და updatedAt-ს ერთ სერვერულ
     დროზე წერს. ტელეფონი მხოლოდ updatedAt-ს წერს და webAt-ს არასოდეს —
     ანუ webAt ≥ updatedAt ნიშნავს, რომ ბოლო ხელი პატრონისაა და ეს ფასი
     YAML-ის მსგავსად მუდმივია: არ ლპება, სანამ ტელეფონი არ გადაწერს ან
     პატრონი არ შეცვლის. ტელეფონის გადაწერის მერე webAt ძველია და 72
     საათის წესი ისევ მოქმედებს. (იგივე ფუნქცია catalogue.js-შიც.) */
  function manual(doc) {
    if (!doc || !doc.webAt) return false;
    var w = Date.parse(doc.webAt), u = Date.parse(doc.updatedAt);
    return isFinite(w) && isFinite(u) && w >= u;
  }

  /* fleet/_settings → phoneLive. სანამ პატრონი ზუსტად `true`-ს არ დაწერს,
     ტელეფონის გამოქვეყნებულ დოკუმენტებს (ფასი, კალენდარი) საიტი საერთოდ არ
     უყურებს: ჩანს ის, რაც build-მა დაწერა, და ის, რაც პატრონმა პანელში.
     დოკუმენტი აკლია, ვერ იკითხება ან სხვა მნიშვნელობაა — გამორთულია.
     (იგივე წესი catalogue.js-შიც: manual / fresh.) */
  var SETTINGS = null, settingsOnce = null;
  function phoneLive(settings){ return !!settings && settings.phoneLive === true; }
  /* პატრონის ხელი `web` ფენაშია — ტელეფონი მას არასოდეს წერს, ამიტომ მისი
     გამოქვეყნება ხელის ფასს ვეღარ შლის. ფენა მოქმედებს ყოველთვის, სანამ
     phoneLive გამორთულია; ჩართულზე კი მანამდე, სანამ ტელეფონი მასზე გვიან არ
     გამოაქვეყნებს. შედეგი ჩვეულებრივი ხელის დოკუმენტია (webAt = updatedAt),
     ამიტომ დანარჩენი წესები უცვლელია. იგივე ფუნქცია catalogue.js-სა და
     admin-fleet.js-შიც — tests/fleet-trust-contract.test.js მათ ადარებს. */
  function layered(doc, settings){
    var web = doc && doc.web, at = web && typeof web === 'object' ? Date.parse(web.at) : NaN;
    if (!isFinite(at)) return doc;
    var out = {};
    if (phoneLive(settings) && Date.parse(doc.updatedAt) > at) {
      Object.keys(doc).forEach(function(k){ if (k !== 'web') out[k] = doc[k]; });
      return out;
    }
    Object.keys(web).forEach(function(k){ if (k !== 'at' && k !== 'by') out[k] = web[k]; });
    ['id', 'slug'].forEach(function(k){ if (doc[k] !== undefined) out[k] = doc[k]; });
    out.webAt = out.updatedAt = web.at;
    return out;
  }
  function fresh(doc, maxAgeMs, settings){
    if (!doc || !doc.updatedAt || doc.retired) return false;
    if (manual(doc)) return true;
    if (!phoneLive(settings)) return false;
    var t = Date.parse(doc.updatedAt);
    return isFinite(t) && (Date.now() - t) < maxAgeMs;
  }
  /* მანქანა მოხსნილია საიტიდან? `doc` — layered()-ის შედეგი; ასაკი არ აინტერესებს.
     (იგივე ფუნქცია catalogue.js-სა და admin-fleet.js-ში, slugKey-ც.) */
  function hidden(doc, settings){ return !!doc && !!doc.retired && (manual(doc) || phoneLive(settings)); }
  function slugKey(s){ return String(s).trim().toLowerCase().replace(/[\s_-]+/g, '-'); }
  /* ერთი მანქანის დოკუმენტები სხვადასხვა დაწერილობით („Toyota_Corolla"): რომელი
     მოქმედებს? ვისაც ნდობის წესი ენდობა, ის სჯობს იმას, ვისაც არა; ორივეს — უფრო
     ახალი; თანაბრებში `site`, საიტის ზუსტი დაწერილობა. `docs` — layered()-ის
     შედეგები, `_slug`-ით. (იგივე ფუნქცია სამივე სკრიპტში.) */
  function pick(docs, settings, site) {
    function rank(d) {
      if (hidden(d, settings)) return 2;
      if (!(Number(d.p1) > 0)) return 0;
      return fresh(d, TRUST_MS, settings) ? 2 : fresh(d, CARD_MS, settings) ? 1 : 0;
    }
    function time(d) { return Date.parse(manual(d) ? d.webAt : d.updatedAt) || 0; }
    var best = null;
    docs.forEach(function (d) {
      var by = best ? rank(d) - rank(best) || time(d) - time(best) : 1;
      if (by > 0 || (by === 0 && (d._slug === site || (best._slug !== site && d._slug < best._slug)))) best = d;
    });
    return best;
  }
  function hiddenCar(slug){ return hidden((LIVE_RES[slug] || {}).fleet, SETTINGS); }
  function freshDoc(doc){ return fresh(doc, TRUST_MS, SETTINGS); }
  /* ── სხვა ქალაქში დატოვების საფასური: fleet/_fees ────────────────────
     თანხას მხოლოდ პატრონი წერს (აპი ან პანელი) და ნდობის წესი იგივეა, რაც ფასზე.
     უცნობი, ძველი, ნული ან ტექსტი — „ვერ ვიტყვით": ნაგულისხმევი ციფრი არ არსებობს.
     fresh საათს თვითონ კითხულობს, ამიტომ `nowMs` ფანჯარას წევს და არა წესს.
     100000 — წესების ზღვარი: მეტს ჩანაწერი ვერ გაივლიდა. */
  function oneWayFrom(feesDoc, settings, nowMs) {
    var d = layered(feesDoc, settings), none = { known: false, gel: 0 };
    if (!fresh(d, TRUST_MS - ((nowMs === undefined ? Date.now() : nowMs) - Date.now()), settings)) return none;
    var v = d.oneWayGel;
    return typeof v === 'number' && isFinite(v) && v > 0 && v <= 100000 ? { known: true, gel: round2(v) } : none;
  }
  /* ჯერ იმ სიიდან, რომელსაც გვერდი ისედაც კითხულობს (catalogue.js-ის ტაბის ქეში, variants-ის
     სია). გვერდების უმეტესობაზე სია არ იკითხება — მაშინ, და მხოლოდ სხვა ქალაქის არჩევისას,
     ერთი დოკუმენტი: fleet/_fees (და _settings, თუ ჯერ არ წაგვიკითხავს). შედეგი ტაბში 5 წუთს
     ინახება, როგორც სია. */
  var FEES = null, feesOnce = null, feesWait = null, feesChecking = false, feesFailed = false;
  var FEES_KEY = 'rentup.fees.v1', FEES_MS = 5 * 60 * 1000;
  /* _settings-ზე პასუხი მივიღეთ („არ არსებობს"-იც პასუხია). SETTINGS === null ამას არ ამბობს. */
  var settingsRead = false;
  /* sure — ვიცით თუ არა, ჩართულია ტელეფონი: სიაში `_settings` ყოველთვის ჩანს, თუ არსებობს. */
  function seeList(docs, at, sure) {
    var out = { fees: null, settings: null, at: at, sure: sure };
    docs.forEach(function (d) {
      var id = String((d && d.name) || '').split('/').pop();
      if (id === '_fees') out.fees = fsDoc(d); else if (id === '_settings') out.settings = fsDoc(d);
    });
    FEES = out;
  }
  function tabDocs(key) {
    try {
      var c = JSON.parse(window.sessionStorage.getItem(key)), age = Date.now() - c.at;
      if (age >= 0 && age < FEES_MS && Array.isArray(c.docs)) return c;
    } catch (e) { /* ქეში არ არის */ }
    return null;
  }
  function tabList() { var c = tabDocs('rentup.fleet.v1'); return c && c.docs; }
  function oneWayFee() {
    var c = tabDocs('rentup.fleet.v1') || (FEES ? null : tabDocs(FEES_KEY));
    if (c && !(FEES && FEES.at > c.at)) seeList(c.docs, c.at, true);
    if (FEES) return oneWayFrom(FEES.fees, SETTINGS || FEES.settings, Date.now());
    return { known: false, gel: 0, checking: feesChecking };
  }
  function documentsUrl() {
    return 'https://firestore.googleapis.com/v1/projects/' + (window.FH_CFG || {}).projectId + '/databases/(default)/documents/';
  }
  function readDoc(id) {
    return fetch(documentsUrl() + 'fleet/' + id).then(function (r) {
      if (r.ok) return r.json();
      if (r.status === 404) return { name: 'fleet/' + id };   /* „არ არსებობს" პასუხია: პატრონს თანხა არ უწერია */
      throw new Error('fees ' + r.status);
    });
  }
  function keepFee(raw) {
    var d = fsDoc(raw), web = d && d.web, sure = settingsRead || !!(FEES && FEES.sure), settings = SETTINGS || (FEES && FEES.settings);
    /* `_settings` ვერ წავიკითხეთ, ანუ ჩართულია თუ არა ტელეფონი — არ ვიცით. ხელით ჩაწერილი
       მხოლოდ მაშინ ითქმის, თუ მასზე ახალი აპის ჩანაწერი არ არის: ის შეიძლება უკვე შეცვლილი იყოს. */
    if (!sure && (!(web && isFinite(Date.parse(web.at))) || Date.parse(d.updatedAt) > Date.parse(web.at))) { var e = new Error('settings'); e.unsure = true; throw e; }
    var docs = [raw, { name: 'fleet/_settings', fields: { phoneLive: { booleanValue: phoneLive(settings) } } }];
    seeList(docs, Date.now(), sure);
    if (sure) try { window.sessionStorage.setItem(FEES_KEY, JSON.stringify({ at: FEES.at, docs: docs })); } catch (e) { /* ქეშის გარეშეც მუშაობს */ }
  }
  /* `again` — კლიენტმა არჩევანი თავიდან გააკეთა: ჩავარდნილს კიდევ ერთხელ ვცდით. */
  function askFees(again) {
    oneWayFee();
    if (FEES || (feesOnce && !(again && feesFailed)) || !(window.FH_CFG || {}).projectId || typeof fetch !== 'function') return;
    settingsOnce = settingsOnce || readDoc('_settings').then(function (j) { settingsRead = true; SETTINGS = fsDoc(j); }).catch(function () { settingsOnce = null; });
    feesFailed = false; feesChecking = true;
    var run = feesOnce = Promise.all([readDoc('_fees'), settingsOnce]).then(function (a) {
      if (!FEES) keepFee(a[0]);               /* სია ამასობაში მოვიდა — ის რჩება */
    }).catch(function () { feesFailed = true; }).then(tell);
    function tell() {
      if (feesOnce !== run) return;
      feesChecking = false;
      document.dispatchEvent(new CustomEvent('fh:oneway-fee'));
    }
    feesWait = new Promise(function (done) {
      var timer = setTimeout(function () { tell(); done(); }, LIVE_WAIT_MS);
      run.then(function () { clearTimeout(timer); done(); });
    });
  }
  /* გაგზავნისას: გვერდი ღია დარჩა და თანხა 5 წუთზე ადრეა წაკითხული — ერთხელ ვამოწმებთ.
     ვერ წაიკითხა ან 3 წამში არ მოვიდა — რჩება ის, რაც კლიენტმა ნახა; დაგვიანებული პასუხი
     უკვე გაგზავნილს არ ცვლის. */
  function recheckFee() {
    oneWayFee();
    if (!FEES || Date.now() - FEES.at < FEES_MS || !(window.FH_CFG || {}).projectId || typeof fetch !== 'function') return Promise.resolve();
    return new Promise(function (done) {
      var over = false, timer = setTimeout(function () { over = true; done(); }, LIVE_WAIT_MS);
      readDoc('_fees').then(function (raw) { if (!over) keepFee(raw); }).catch(function (e) {
        /* ქსელი ჩავარდა — რჩება ნაჩვენები; აპმა კი ამასობაში გამოაქვეყნა და გადამრთველი უცნობია — თანხა აღარ ვიცით. */
        if (e && e.unsure && !over) FEES = { fees: null, settings: null, at: Date.now(), sure: false };
      })
        .then(function () { clearTimeout(timer); done(); });
    });
  }
  /* ცოცხალ ფასს ველოდებით, მაგრამ არა უსასრულოდ: ტუნელში მყოფ ტელეფონს
     fetch არასოდეს დაუბრუნდება, ფორმა კი „იგზავნება…"-ზე არ უნდა გაჩერდეს.
     fetchLive-ის დაქეშილ promise-ს არ ვეხებით — დაგვიანებული პასუხი ისევ
     ჩაიწერება FH_CFG.cars-ში და შემდეგ გათვლას გამოადგება. */
  var LIVE_WAIT_MS = 3000;
  function liveWithin(slug, ms){
    return new Promise(function(resolve){
      var timer = setTimeout(function(){ resolve(null); }, ms);
      fetchLive(slug).then(function(d){ clearTimeout(timer); resolve(d); },
        function(){ clearTimeout(timer); resolve(null); });
    });
  }
  /* გვერდი 72 საათზე მეტხანს შეიძლება ღია დარჩეს. ცოცხალი დოკუმენტი, რომელიც
     გახსნისას სანდო იყო, ახლა აღარ არის — მისი ფასი FH_CFG.cars-იდან უნდა
     წავიდეს და ჩაშენებული დაბრუნდეს, თორემ ფორმა ისევ იმ ფასს ეტყოდა კლიენტს,
     რომელსაც freshDoc უკვე აღარ ენდობა, და ჯავშანი მას 'live'-ად ჩაიწერდა.
     იგივე ზღვარი, რაც busyFor-ში და ყველგან — freshDoc.

     ვადა `overlaid`-ზე არის დამოკიდებული და არა `priced`-ზე: ეს ორი სხვადასხვა
     კითხვაა. `overlaid` — დოკუმენტის ფასი FH_CFG.cars-ში ზის (და ასაკი მას
     ეხება); `priced` — ფიგურა მთლიანად მისგანაა და 'live' ეტიკეტს იმსახურებს.
     ცოცხალი p1 ჩაშენებული დეპოზიტით overlaid-ია, priced კი არა — და 72
     საათის მერე მისი ფასიც უნდა წავიდეს, თორემ მხოლოდ 'built' ეტიკეტი
     დარჩებოდა გაძველებული ციფრის წინაშე. */
  function expireLive(slug){
    var d = LIVE_RES[slug];
    if (!d || !d.overlaid || freshDoc(d.fleet)) return;
    d.overlaid = false;
    d.priced = false;
    var cfg = window.FH_CFG;
    if (!cfg || !cfg.cars) return;
    if (d.prev) cfg.cars[slug] = d.prev; else delete cfg.cars[slug];
    /* დამგეგმავის ბარათი იმავე ფასს წერს — ისიც თავიდან უნდა დაიხატოს. */
    document.dispatchEvent(new CustomEvent('fh:live-availability', { detail: { slug: slug } }));
  }
  /* იმავე მანქანის დოკუმენტები სხვა დაწერილობით. კატალოგის ტაბის ქეშში თუ სია
     უკვე არის, იქიდან — მაშინ დიალოგი იმავეს ირჩევს, რასაც ბარათი აჩვენებს;
     თუ არა, სია იკითხება მხოლოდ მაშინ, როცა ზუსტი დოკუმენტი აკლია, გვერდზე ერთხელ.
     მხოლოდ ჩართულ ტელეფონზე: პანელი ყოველთვის ზუსტ მისამართზე წერს. */
  var listOnce = null;
  function variants(slug, base, missing){
    var docs = tabList();
    if (!docs && !missing) return Promise.resolve([]);
    if (!docs) {
      listOnce = listOnce || fetch(base + 'fleet?pageSize=300')
        .then(function(r){ return r.ok ? r.json() : null; })
        .then(function(json){ if (json && json.documents) seeList(json.documents, Date.now(), true); return json; }).catch(function(){ return null; });
    }
    return (docs ? Promise.resolve({ documents: docs }) : listOnce).then(function(json){
      return ((json && json.documents) || []).map(function(d){
        var id = String((d && d.name) || '').split('/').pop();
        return id !== slug && id.charAt(0) !== '_' && slugKey(id) === slugKey(slug) ? named(id, fsDoc(d)) : null;
      }).filter(Boolean);
    }).catch(function(){ return []; });
  }
  function named(id, doc){
    doc = layered(doc, SETTINGS);
    if (doc) doc._slug = id;
    return doc;
  }
  function fetchLive(slug){
    if (!slug || slug.charAt(0) === '_') return Promise.resolve(null);
    if (LIVE[slug]) return LIVE[slug];
    var pid = (window.FH_CFG || {}).projectId;
    if (!pid || typeof fetch !== 'function') return Promise.resolve(null);
    var base = documentsUrl();
    function grab(col, id){
      return fetch(base + col + '/' + encodeURIComponent(id || slug))
        .then(function(r){
          if (id === '_settings') settingsRead = r.ok || r.status === 404;
          return r.ok ? r.json() : null;
        })
        .then(fsDoc)
        .catch(function(){ return null; });
    }
    settingsOnce = settingsOnce || grab('fleet', '_settings').then(function(d){ SETTINGS = d; });
    LIVE[slug] = Promise.all([grab('fleet'), grab('availability'), settingsOnce]).then(function(a){
      var exact = named(slug, a[0]);
      if (!phoneLive(SETTINGS)) return use(exact, a[1]);
      return variants(slug, base, !exact).then(function(list){
        return use(list.length ? pick((exact ? [exact] : []).concat(list), SETTINGS, slug) : exact, a[1]);
      });
    });
    function use(fleet, avail){
      var d = { fleet: fleet, avail: avail };
      LIVE_RES[slug] = d;
      /* ცოცხალი ფასი ჩაშენებულს ფარავს — quoteFor ავტომატურად აიღებს. */
      if (freshDoc(d.fleet)) {
        var cfg = window.FH_CFG = window.FH_CFG || {};
        cfg.cars = cfg.cars || {};
        var prev = cfg.cars[slug] || {};
        d.prev = cfg.cars[slug] || null;   /* ვადის გასვლისას აქ ვბრუნდებით */
        /* ჯაჭვი გამოთვლილ მნიშვნელობებზე გადის და არა ნედლ დოკუმენტზე:
           p30-ის გარეშე მოსული დოკუმენტი 30+ დღეს 0 ₾-ად აფასებდა და იმ
           ნულს ჯავშანშიც წერდა.

           ცოცხალ დოკუმენტს მხოლოდ მაშინ ვუშვებთ ფასში, თუ მას თავად აქვს
           დადებითი p1. p1-ის გარეშე (ან ნულით) მოსული დოკუმენტი ფასს არ
           ცვლის და არც 'live'-ად ითვლება — წინათ ეს ჯაჭვი ჩაშენებულ p1-ზე
           ჩამოდიოდა და მაინც `priced`-ს ისახავდა, ანუ ჯავშანი 'live'-ს წერდა
           deploy-ის დღის ფასზე, რომელიც პატრონს არ დაუდგენია.
           დეპოზიტიც ფიგურის ნაწილია: 'live' მხოლოდ მაშინ, როცა ისიც
           დოკუმენტიდან მოვიდა (ან ჩაშენებულშიც არ არის და ჩანაცვლებული არაფერია).
           ნაწილობრივ ცოცხალი ფასი ფორმაში მაინც ჩანს, მაგრამ 'built'-ად
           იწერება — ეს ფრთხილი მხარეა: პატრონი ამ რიცხვს დადასტურებულად არ
           მიიღებს. */
        var live1 = Number(d.fleet.p1) || 0;
        if (live1 > 0) {
          var p7 = Number(d.fleet.p7) || live1;
          var p30 = Number(d.fleet.p30) || p7;
          var liveDep = Number(d.fleet.dep) || 0;
          var dep = liveDep || Number(prev.dep) || 0;
          d.priced = liveDep > 0 || dep === 0;   /* ჯავშანი ამით იგებს, რომ ფასი ცოცხალია */
          d.overlaid = true;                     /* ფასი დოკუმენტიდან ზის და ასაკს ექვემდებარება */
          cfg.cars[slug] = { p1: live1, p7: p7, p30: p30, dep: dep };
          /* ღია გვერდზე ვადა თვითონ გადის, დიალოგის გახსნის გარეშეც. ხელის ფასს ვადა არ აქვს. */
          if (!manual(d.fleet)) setTimeout(function () { expireLive(slug); }, Date.parse(d.fleet.updatedAt) + TRUST_MS - Date.now() + 1000);
        }
      }
      document.dispatchEvent(new CustomEvent('fh:live-availability', { detail: { slug: slug } }));
      return d;
    }
    return LIVE[slug];
  }
  /* true = მოთხოვნილ შუალედში არის ღამე, რომელზეც არც ერთი ერთეული არ არის
     თავისუფალი. მხოლოდ ახალ (72სთ) მონაცემზე — ძველი პასუხს არ იძლევა. */
  function busyFor(slug, start, end){
    var d = LIVE_RES[slug];
    if (!d || !freshDoc(d.avail)) return false;
    var a = d.avail;
    if (!Array.isArray(a.free)) return false;
    /* UTC-ში: ადგილობრივი შუადღეებით თვლა საათის გადაწევისას დაბრუნების
       დღესაც ითვლიდა და თავისუფალ მანქანას დაკავებულად აჩვენებდა. */
    var from = Date.parse(String(a.from) + 'T00:00:00Z');
    var s = Date.parse(start + 'T00:00:00Z'), e = Date.parse((end > start ? end : nextDay(start)) + 'T00:00:00Z');
    if (!isFinite(from) || !isFinite(s) || !isFinite(e)) return false;
    for (var t = s; t < e; t += 86400000) {
      var i = Math.round((t - from) / 86400000);
      if (i >= 0 && i < a.free.length && Number(a.free[i]) <= 0) return true;
    }
    return false;
  }

  function validDate(v){return /^\d{4}-\d{2}-\d{2}$/.test(v||'');}
  function sourceDates(){
    var from=document.querySelector('#datefrom'),to=document.querySelector('#dateto'),day=document.querySelector('#expday');
    var saved={};try{saved=JSON.parse(localStorage.getItem('fh-rental-dates')||'{}');}catch(e){}
    var s=(from&&from.value)||(day&&day.value)||saved.start||'', e=(to&&to.value)||saved.end||'';
    var q=new URLSearchParams(location.search);s=q.get('start')||q.get('from')||s;e=q.get('end')||q.get('to')||e;
    /* წარსული თარიღი (ძველი ბმული, გუშინდელი არჩევანი) ფორმაში არ ჯდება. */
    if(validDate(s)&&s<todayLocal())s='';
    if(validDate(e)&&e<(validDate(s)?s:todayLocal()))e='';
    if(validDate(s)&&!validDate(e))e=nextDay(s);
    return {start:validDate(s)?s:'',end:validDate(e)?e:''};
  }
  function rememberDates(){var d=sourceDates();if(d.start||d.end)try{localStorage.setItem('fh-rental-dates',JSON.stringify(d));}catch(e){}}
  function bootDialog(){
    var dialog=document.querySelector('[data-booking-dialog]');if(!dialog)return;
    var form=dialog.querySelector('[data-inquiry]'),choice=dialog.querySelector('[data-booking-choice]'),last=null;
    var done=dialog.querySelector('[data-booking-done]'),card=dialog.querySelector('.booking-modal-card'),page=document.documentElement;
    function lock(on){[document.body,page].forEach(function(el){if(el)el.classList[on?'add':'remove']('booking-open');});}
    var noted='';
    function showForm(){done.hidden=true;form.hidden=false;form.querySelector('.inquiry-status').textContent='';}
    /* ტელეფონის „უკან" ღილაკი დიალოგს ხურავს და გვერდზე გვტოვებს: გახსნისას ისტორიას
       ერთი ნიშნიანი ჩანაწერი ემატება, იმავე მისამართით (#tour= / #trip= უცვლელია და
       hashchange არ ხდება). ჩანაწერს მხოლოდ დახურვა ხსნის; popstate დიალოგს არასოდეს
       ხსნის. ისტორია თუ მიუწვდომელია, დიალოგი ისე მუშაობს, როგორც უმისოდ. */
    var hist=window.history,leaving=false;
    function marked(){try{return !!(hist.state&&hist.state.fhBooking);}catch(e){return false;}}
    function mark(){if(!leaving&&!marked())try{hist.pushState({fhBooking:1},'');}catch(e){}}
    /* back() ასინქრონულია: მის დასრულებამდე გახსნილი დიალოგის ჩანაწერს popstate დაამატებს. */
    function unmark(){if(leaving||!marked())return;leaving=true;try{hist.back();}catch(e){leaving=false;}}
    if(window.addEventListener)window.addEventListener('popstate',function(){
      if(marked()){if(dialog.hidden)unmark();return;}   /* „წინ" ცარიელ ჩანაწერზე */
      if(leaving){leaving=false;if(!dialog.hidden)mark();return;}
      if(!dialog.hidden)close();
    });
    /* დახურვის back()-ს ბმულმა დაასწრო და გვერდი ბრაუზერის ქეშიდან დაბრუნდა: ის აღარ მოვა. */
    if(window.addEventListener)window.addEventListener('pageshow',function(ev){
      if(!ev.persisted)return;
      leaving=false;if(dialog.hidden)unmark();
    });
    unmark();   /* გვერდი ღია დიალოგით გადაიტვირთა */
    function close(){
      dialog.hidden=true;lock(false);unmark();
      /* წარმატება ნანახია — შემდეგ გახსნაზე ისევ ფორმაა. */
      if(done&&(!done.hidden||(noted&&form.querySelector('.inquiry-status').textContent===noted)))showForm();
      noted='';
      if(vv)fit();
      if(last)last.focus();
    }
    /* ეკრანის კლავიატურა ფურცლის ქვედა ნაწილს (და გაგზავნის ღილაკს) ფარავს:
       iOS-ზე fixed ელემენტი კლავიატურას არ უწევს. ბარათს კლავიატურის ზემოთ ვწევთ. */
    var vv=window.visualViewport;
    function fit(){
      var kb=vv&&!dialog.hidden&&vv.scale<1.05&&window.innerHeight-vv.height>120;
      dialog.style.paddingBottom=kb?Math.max(0,window.innerHeight-vv.height-vv.offsetTop)+'px':'';
      if(card)card.style.maxHeight=kb?Math.round(vv.height*.96)+'px':'';
    }
    if(vv){vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit);}
    /* თარიღები ფორმაში სამ შემთხვევაში ჯდება: ფორმა ცარიელია; გვერდზე (ან
       დამახსოვრებულში) ისინი წინა გახსნის მერე შეიცვალა; ან დამგეგმავმა
       თვითონ გახსნა დიალოგი თავისი თარიღებით (planned). სხვა დროს კლიენტის
       აკრეფილს არ ვეხებით: შეცვლილი თარიღი ხელახალ გაგზავნას ახალ
       მოთხოვნად (და დუბლად) აქცევდა. */
    var seenDates=JSON.stringify(sourceDates());
    function open(trigger,planned){
      last=trigger;
      /* გაგზავნა გრძელდება: დიალოგს მხოლოდ ისევ ვაჩვენებთ. ფორმის შეცვლა
         „მიღებულია"-ს იმ მანქანას დააწერდა, რომელზეც არაფერი გაგზავნილა. */
      if(form.dataset.sending){dialog.hidden=false;lock(true);mark();var x=dialog.querySelector('[data-booking-close]');if(x)x.focus();return false;}
      var note='';
      if(done&&!done.hidden){
        /* დასტური დახურულ დიალოგში მოვიდა — კლიენტს არ უნახავს. ახალი ფორმა
           იხსნება, დასტური კი ერთხელ ითქმის, მანქანითა და თარიღებით. */
        note=[done.querySelector('[data-done-car]').textContent,'\u200E'+done.querySelector('[data-done-dates]').textContent+'\u200E',
          done.querySelector('[data-done-text]').textContent].filter(Boolean).join(' · ');
        showForm();
      }
      var dates=sourceDates(),now=JSON.stringify(dates),s=form.querySelector('[name="start"]'),e=form.querySelector('[name="end"]');
      if(planned||now!==seenDates||(!s.value&&!e.value)){if(dates.start)s.value=dates.start;if(dates.end)e.value=dates.end;}
      seenDates=now;
      e.min=s.value||e.min;
      var car=trigger.dataset.carName||'',slug=trigger.dataset.car||'';form.querySelector('[name="requested_car"]').value=car;form.querySelector('[name="context"]').value=slug||form.querySelector('[name="context"]').value;
      var slugField=form.querySelector('[name="car_slug"]');if(slugField)slugField.value=slug;
      choice.hidden=!car;choice.querySelector('strong').textContent=car;
      document.dispatchEvent(new CustomEvent('fh:booking-car',{detail:{slug:slug,name:car}}));
      dialog.hidden=false;lock(true);mark();if(card)card.scrollTop=0;setTimeout(function(){s.focus();},30);
      if(note)form.querySelector('.inquiry-status').textContent=note;
      noted=note;
      return true;
    }
    document.addEventListener('click',function(ev){var trigger=ev.target.closest('[data-booking-open]');if(trigger){ev.preventDefault();open(trigger);return;}if(ev.target===dialog||ev.target.closest('[data-booking-close]'))close();});
    document.addEventListener('keydown',function(ev){if(ev.key==='Escape'&&!dialog.hidden)close();});
    ['datefrom','dateto','expday'].forEach(function(id){var el=document.getElementById(id);if(el)el.addEventListener('change',rememberDates);});
    /* საჯარო გასაღები სხვა სკრიპტებისთვის (დამგეგმავი). იქცევა ისე, როგორც
       [data-booking-open]-ზე დაჭერა; `car` მხოლოდ შეთავაზებული slug-ია.
       კლიენტის დაწერილ შენიშვნას არ ვშლით — მხოლოდ ჩვენს ძველ ტექსტს. */
    var autoNotes='';
    openPublic=function(opts){
      opts=opts||{};
      var slug=opts.car&&((window.FH_CFG||{}).cars||{})[opts.car]?String(opts.car):'',back=document.activeElement;
      var trigger={dataset:{car:slug,carName:slug?carNameOf(slug):''},closest:function(){return this;},
        focus:function(){if(back&&back.focus)back.focus();}};
      if(!open(trigger,true))return true;   /* წინა მოთხოვნა ჯერ იგზავნება */
      var notes=form.querySelector('[name="notes"]'),text=String(opts.notes||'').slice(0,1500);
      if(notes&&text&&(!notes.value.trim()||notes.value===autoNotes)){notes.value=text;autoNotes=notes.value;}
      if(window.RentUpAnalytics&&window.RentUpAnalytics.carParams)window.RentUpAnalytics.track('booking_started',window.RentUpAnalytics.carParams(trigger));
      return true;
    };
  }
  /* მანქანის სახელი slug-ით: დამგეგმავის მონაცემიდან ან გვერდის ღილაკიდან. */
  function carNameOf(slug){
    var fleet=(window.PLANNER_DATA||{}).fleet||[],i;
    for(i=0;i<fleet.length;i++)if(fleet[i].s===slug)return fleet[i].n;
    var nodes=document.querySelectorAll('[data-car-name]');
    for(i=0;i<nodes.length;i++)if(nodes[i].dataset.car===slug)return nodes[i].dataset.carName;
    return slug;
  }
  /* გვერდზე დიალოგი არ არის — false, და გამომძახებელი სხვა გზას სთავაზობს. */
  var openPublic=function(){return false;};
  /* layered / manual / fresh / hidden / slugKey / pick — ნდობის წესი; ხელმისაწვდომია მხოლოდ იმისთვის, რომ
     ტესტმა იგი catalogue.js-ისა და admin-fleet.js-ის ვარიანტებს შეადაროს.
     quote(slug, start, end) — დიალოგის ფასი FH_CFG.cars-ის მანქანაზე (სეზონი rental-შია). */
  window.FH_BOOKING={open:function(opts){return openPublic(opts);},layered:layered,manual:manual,fresh:fresh,hidden:hidden,slugKey:slugKey,pick:pick,quote:quote,oneWayFee:oneWayFee,oneWayFrom:oneWayFrom,documentOf:documentOf,leastOf:leastOf,oneWayNotes:oneWayNotes};
  function bootInquiry(){document.querySelectorAll('[data-inquiry]').forEach(initInquiry);bootDialog();}
  function bootAll(){boot();bootInquiry();}
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootAll); else bootAll();
}());
