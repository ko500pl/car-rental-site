/* /agent/ — აგენტის (სასტუმროს რისეფშენი და მისთანანი) გვერდი.
   ═══════════════════════════════════════════════════════════════════════
   აგენტი შედის, ხედავს იმავე მანქანებსა და ფასებს, რასაც /fleet/ აჩვენებს, ჯავშნის
   სტუმრისთვის სტანდარტულ ფასად ან ძვირად და ხედავს თავის საკომისიოს.

   * რომელი მანქანა არსებობს და რა ღირს — window.FH_BOOKING (layered / fresh / hidden /
     pick / slugKey), დიალოგის წესი. აქ ახალი წესი არ არის; tests/agent.test.js შედეგს
     ნამდვილ catalogue.js-ს ადარებს.
   * სტანდარტული თანხა — FH_BOOKING.quote().rental: რასაც დიალოგი კლიენტს ქირად უწერს,
     სეზონიანად, დეპოზიტის გარეშე.
   * საკომისიო — FH_AGENT_MATH.commission. პროცენტს აგენტი არ წერს: ის `agents/{uid}`-იდანაა
     და წესები ადარებს.
   * გაგზავნა — ერთი batch: bookings/{id} + agentSales/{id}. ან ორივე, ან არცერთი.
   * fleet და availability ვიზიტზე ერთხელ იკითხება (30 წუთზე მეტხანს ღია გვერდი
     ახალ ვიზიტად ითვლება: ძველი ფასით გაგზავნა საკომისიოს გააფუჭებდა).

   პაროლი მხოლოდ SDK-ს გადაეცემა: არც მდგომარეობაში ინახება, არც HTML-ში, არც ჟურნალში. */
(function () {
  'use strict';
  var B = window.FH_BOOKING, C = window.FH_ADMIN, M = window.FH_AGENT_MATH, CFG = window.FH_AGENT_CFG || {};
  var esc = C.esc;
  var HOUR = 3600000, DAY = 24 * HOUR, PRICE_MS = 72 * HOUR, CARD_MS = 30 * DAY, VISIT_MS = HOUR / 2;
  var WAIT_MS = 15000, MAX_DAYS = 365, SALES_DAYS = 90, LANG_KEY = 'rentup.agent.lang';

  var TEXT = {
    ka: {
      title: 'აგენტის გვერდი', loading: 'იტვირთება…', retry: 'თავიდან ცდა', langs: 'ენა',
      loginTitle: 'აგენტის შესვლა', loginLead: 'შედით ელფოსტითა და პაროლით, რომელიც RentUp-მა მოგცათ.', email: 'ელფოსტა', password: 'პაროლი', signIn: 'შესვლა', signingIn: 'შედის…', forgot: 'დაგავიწყდათ პაროლი? მიმართეთ RentUp-ს.', signOut: 'გასვლა',
      uidHelp: 'თუ RentUp-მა გთხოვათ, ეს კოდი ოფისს გადაეცით:', copy: 'კოდის კოპირება', copied: 'კოდი დაკოპირდა.', copyHand: 'ავტომატურად ვერ დაკოპირდა — კოდი მონიშნეთ და ხელით დააკოპირეთ.', offNote: 'თქვენი ანგარიში გამორთულია: ახალ ჯავშანს ვერ გაგზავნით. აქ ჩანს, რა გაყიდეთ და რა გადაგიხადეს. კითხვებით ოფისს მიმართეთ.', oldPage: 'გვერდის ნაწილი მოძველებულია — განაახლეთ გვერდი. თუ არ უშველა, მიმართეთ ოფისს.', reloadPage: 'გვერდის განახლება',
      denied: 'ეს ანგარიში აგენტი არ არის.', deniedHelp: 'თუ აგენტი უნდა იყოს, მიმართეთ RentUp-ს.', signedAs: 'შესული ხართ როგორც', loadError: 'გვერდი ვერ ჩაიტვირთა',
      eCred: 'ელფოსტა ან პაროლი არასწორია.', eMany: 'ძალიან ბევრი მცდელობა — სცადეთ რამდენიმე წუთში.', eNet: 'ინტერნეტთან კავშირი არ არის. შეამოწმეთ და სცადეთ თავიდან.', eDisabled: 'ეს ანგარიში გათიშულია.', eTimeout: 'პასუხი არ მოვიდა. შეამოწმეთ ინტერნეტი და სცადეთ თავიდან.', eWeak: 'ახალი პაროლი მინიმუმ 6 სიმბოლო უნდა იყოს.', eOther: 'ვერ შესრულდა. სცადეთ თავიდან.',
      navCars: 'მანქანები', navSales: 'ჩემი ჯავშნები', navPassword: 'პაროლი', terms: 'თქვენი საკომისიო: სტანდარტული თანხის {b}% და მასზე მეტად აღებულის {m}%.',
      start: 'წაყვანა', end: 'დაბრუნება', pickDates: 'აირჩიეთ თარიღები — გამოჩნდება, რომელი მანქანაა თავისუფალი და რა ღირს.', day1: '1 დღე', days: '{n} დღე', perDay: 'დღეში',
      free: 'თავისუფალია', busy: 'დაკავებულია', ask: 'დასაზუსტებელია', askHelp: '„დასაზუსტებელია“ ნიშნავს, რომ ახალი კალენდარი არ გვაქვს: მოთხოვნა გააგზავნეთ და RentUp დაგიდასტურებთ.', tier1: '1–6 დღე', tier7: '7–29 დღე', tier30: '30+ დღე', deposit: 'დეპოზიტი', season: 'სეზონური {p}% უკვე შედის',
      book: 'დაჯავშნა', noPrice: 'ამ მანქანის ფასი ახლა დადასტურებული არ არის — მიმართეთ RentUp-ს.', noCars: 'მანქანები ვერ მოიძებნა.', listFailed: 'მანქანების სია სრულად ვერ ჩაიტვირთა — ნაწილი შეიძლება აკლდეს.',
      back: 'მანქანებთან დაბრუნება', formTitle: 'ჯავშანი სტუმრისთვის', guest: 'სტუმრის სახელი', guestPhone: 'სტუმრის ტელეფონი / WhatsApp', phoneHint: '+995 5XX XX XX XX', pickup: 'აღების ადგილი (არასავალდებულო)', note: 'შენიშვნა (არასავალდებულო)', daily: 'ფასი დღეში, ₾', dailyHelp: 'სტანდარტული — {p} დღეში. შეგიძლიათ გაზარდოთ, შემცირება არ შეიძლება.',
      way: 'სად დააბრუნებს სტუმარი მანქანას?', total: 'სტუმარი სულ იხდის', totalAsk: 'სტუმარი სულ იხდის, სხვა ქალაქის საფასურის გარეშე', depositPlus: 'პლუს დასაბრუნებელი დეპოზიტი', wayHome: 'თბილისში', wayAway: 'სხვა ქალაქში', city: 'ქალაქი', eCity: 'ჩაწერეთ ქალაქი (მინიმუმ 2 ასო).', wayFee: 'სხვა ქალაქში დატოვება', wayAsk: 'სხვა ქალაქში დატოვების საფასური ოფისთან თანხმდება.', wayApart: 'ეს საფასური საკომისიოში არ ითვლება.',
      std: 'სტანდარტული თანხა', sold: 'სტუმარი იხდის', commission: 'თქვენი საკომისიო', ifConfirmed: 'საკომისიო მაშინ ითვლება, როცა RentUp ჯავშანს დაადასტურებს.', busyWarn: 'ამ თარიღებზე მანქანა დაკავებული ჩანს. მოთხოვნის გაგზავნა მაინც შეგიძლიათ — სტუმარს ჯერ ნუ დაჰპირდებით.', askWarn: 'ახალი კალენდარი არ გვაქვს — სტუმარს დაპირდით მხოლოდ RentUp-ის დადასტურების მერე.',
      send: 'მოთხოვნის გაგზავნა', sending: 'იგზავნება…', sent: 'მოთხოვნა გაგზავნილია. RentUp შეამოწმებს და დაადასტურებს.', sendFailed: 'ვერ გაიგზავნა. რაც შეავსეთ, აქვეა — სცადეთ თავიდან.', sendDenied: 'მოთხოვნა არ მიიღეს: ოფისმა თქვენი პროფილი შეცვალა ან გამორთო. განაახლეთ გვერდი და სცადეთ თავიდან.', availChanged: 'კალენდარი ახლახან განახლდა — წაიკითხეთ გაფრთხილება ზემოთ. თუ მაინც გსურთ, გაგზავნეთ თავიდან.', leaveAsk: 'მოთხოვნა ჯერ კიდევ იგზავნება. თუ ახლა გახვალთ, შეიძლება საერთოდ არ გაიგზავნოს. მაინც გავიდეთ?', leftPending: 'წინა მოთხოვნა შეიძლება არ გაგზავნილა. შედით თავიდან და შეამოწმეთ „ჩემი ჯავშნები“, სანამ ხელახლა გააგზავნით.', profileBad: 'თქვენი აგენტის პროფილი არასრულია — მიმართეთ ოფისს.', staleLists: 'კალენდარი და ფასი ახლა ვერ შევამოწმეთ — შეიძლება მოძველებული იყოს. თუ მაინც გსურთ, გააგზავნეთ.', recheck: 'თავიდან შემოწმება', stillBad: 'შევამოწმეთ — პროფილი ჯერ ისევ არასრულია.', sendLate: 'პასუხი ჯერ არ მოვიდა — კავშირი სუსტია. გვერდი არ დახუროთ და არ გახვიდეთ: სანამ ღიაა, კავშირის აღდგენისას გაგზავნა გაგრძელდება. თუ დაიხურა, მოთხოვნა შეიძლება დაიკარგოს — შეამოწმეთ „ჩემი ჯავშნები“.', sendWaiting: 'წინა მოთხოვნა ჯერ კიდევ კავშირს ელოდება. ახალს მის დასრულებამდე ვერ გავაგზავნით.', lateDone: 'წინა მოთხოვნა უკვე გაიგზავნა — ნახეთ „ჩემი ჯავშნები“.', termsChanged: 'თქვენი საკომისიოს პირობა შეიცვალა. გადაამოწმეთ და გაგზავნეთ თავიდან.', priceChanged: 'ფასი ახლახან განახლდა. გადაამოწმეთ და გაგზავნეთ თავიდან.', fixForm: 'შეამოწმეთ მონიშნული ველები.',
      eName: 'ჩაწერეთ სტუმრის სახელი (მინიმუმ 2 ასო).', ePhone: 'ნომერი + ნიშნითა და ქვეყნის კოდით დაიწყეთ, მაგალითად +44 7700 900123.', eLong: 'ტექსტი ძალიან გრძელია, შეამოკლეთ.', dChoose: 'აირჩიეთ თარიღი.', dPast: 'ეს თარიღი უკვე გავიდა.', dOrder: 'დაბრუნება წაყვანაზე ადრე ვერ იქნება.', dLong: 'მაქსიმუმ 365 დღე.', pLow: 'სტანდარტული ფასია {p} დღეში — ნაკლებად გაქირავება არ შეიძლება.', pBad: 'ჩაწერეთ ფასი რიცხვით, მაგალითად 120.', pHigh: 'ფასი ძალიან დიდია.',
      salesTitle: 'ჩემი ჯავშნები', salesLead: 'ბოლო 90 დღე', noSales: 'ჯერ ჯავშანი არ გაქვთ.', salesFailed: 'სია ვერ განახლდა. შეამოწმეთ ინტერნეტი.', refresh: 'განახლება', st_pending: 'ელოდება დადასტურებას', st_confirmed: 'დადასტურებულია', st_completed: 'დასრულებულია', st_cancelled: 'გაუქმებულია', st_gone: 'წაშლილია', st_other: 'სტატუსი უცნობია', st_changed: 'შეცვლილია', changedNote: 'ჯავშანი გაყიდვის ჩაწერის მერე შეიცვალა, ამიტომ საკომისიო არ ითვლება. მიმართეთ RentUp-ს.', paid: 'საკომისიო გადახდილია', unpaid: 'საკომისიო გადასახდელია', waiting: 'დადასტურების მერე',
      pwTitle: 'პაროლის შეცვლა', pwCurrent: 'ახლანდელი პაროლი', pwNew: 'ახალი პაროლი', pwRepeat: 'ახალი პაროლი კიდევ ერთხელ', pwSave: 'შეცვლა', pwSaving: 'იცვლება…', pwDone: 'პაროლი შეიცვალა.', pwDiffer: 'ახალი პაროლები ერთმანეთს არ ემთხვევა.', pwWrong: 'ახლანდელი პაროლი არასწორია.', pwMaybe: 'პასუხი არ მოვიდა. პაროლი შეიძლება უკვე შეიცვალა — გადით და სცადეთ შესვლა ახალი პაროლით.'
    },
    en: {
      title: 'Agent page', loading: 'Loading…', retry: 'Try again', langs: 'Language',
      loginTitle: 'Agent sign-in', loginLead: 'Sign in with the email and password RentUp gave you.', email: 'Email', password: 'Password', signIn: 'Sign in', signingIn: 'Signing in…', forgot: 'Forgot your password? Contact RentUp.', signOut: 'Sign out',
      uidHelp: 'Give this code to the office if RentUp asked for it:', copy: 'Copy the code', copied: 'Code copied.', copyHand: 'It could not be copied automatically — select the code and copy it by hand.', offNote: 'Your account is switched off: you cannot send new bookings. Here you can see what you sold and what was paid. Ask the office if you have questions.', oldPage: 'Part of this page is out of date — reload the page. If that does not help, contact the office.', reloadPage: 'Reload the page',
      denied: 'This account is not an agent.', deniedHelp: 'If it should be one, contact RentUp.', signedAs: 'Signed in as', loadError: 'The page could not load',
      eCred: 'Wrong email or password.', eMany: 'Too many attempts — try again in a few minutes.', eNet: 'No internet connection. Check it and try again.', eDisabled: 'This account is disabled.', eTimeout: 'No answer. Check your internet connection and try again.', eWeak: 'The new password must have at least 6 characters.', eOther: 'That did not work. Try again.',
      navCars: 'Cars', navSales: 'My bookings', navPassword: 'Password', terms: 'Your commission: {b}% of the standard amount and {m}% of anything charged above it.',
      start: 'Pick-up', end: 'Return', pickDates: 'Choose the dates to see which cars are free and what they cost.', day1: '1 day', days: '{n} days', perDay: 'per day',
      free: 'Free', busy: 'Busy', ask: 'To be confirmed', askHelp: '“To be confirmed” means we have no recent calendar: send the request and RentUp will confirm.', tier1: '1–6 days', tier7: '7–29 days', tier30: '30+ days', deposit: 'Deposit', season: 'seasonal {p}% already included',
      book: 'Book', noPrice: 'The price of this car is not confirmed right now — contact RentUp.', noCars: 'No cars found.', listFailed: 'The car list did not load completely — some cars may be missing.',
      back: 'Back to cars', formTitle: 'Booking for a guest', guest: 'Guest’s name', guestPhone: 'Guest’s phone / WhatsApp', phoneHint: '+44 7XXX XXXXXX', pickup: 'Pick-up place (optional)', note: 'Note (optional)', daily: 'Price per day, ₾', dailyHelp: 'Standard is {p} per day. You may charge more, never less.',
      way: 'Where will the guest return the car?', total: 'The guest pays in total', totalAsk: 'The guest pays in total, without the other-city fee', depositPlus: 'Plus a refundable deposit', wayHome: 'In Tbilisi', wayAway: 'In another city', city: 'City', eCity: 'Enter the city (at least 2 letters).', wayFee: 'Leaving the car in another city', wayAsk: 'The fee for leaving the car in another city is agreed with the office.', wayApart: 'This fee does not count towards your commission.',
      std: 'Standard amount', sold: 'The guest pays', commission: 'Your commission', ifConfirmed: 'The commission counts once RentUp confirms the booking.', busyWarn: 'This car looks busy on these dates. You can still send the request — do not promise it to the guest yet.', askWarn: 'We have no recent calendar — promise the car only after RentUp confirms.',
      send: 'Send request', sending: 'Sending…', sent: 'Request sent. RentUp will check and confirm it.', sendFailed: 'It was not sent. Everything you typed is still here — try again.', sendDenied: 'The request was not accepted: the office changed your profile or switched it off. Reload the page and try again.', availChanged: 'The calendar was just updated — read the warning above. If you still want to, send again.', leaveAsk: 'A request is still being sent. If you sign out now, it may never be sent. Sign out anyway?', leftPending: 'Your previous request may not have been sent. Sign in again and check “My bookings” before sending it once more.', profileBad: 'Your agent profile is incomplete — contact the office.', staleLists: 'We could not check the calendar and the price just now — they may be out of date. If you still want to, send the request.', recheck: 'Check again', stillBad: 'Checked — the profile is still incomplete.', sendLate: 'No answer yet — the connection is weak. Do not close this page or sign out: while it is open, sending continues when the connection returns. If it is closed, the request may be lost — check “My bookings”.', sendWaiting: 'The previous request is still waiting for a connection. A new one cannot be sent until it finishes.', lateDone: 'The previous request has now been sent — see “My bookings”.', termsChanged: 'Your commission terms have changed. Check them and send again.', priceChanged: 'The price was just updated. Check it and send again.', fixForm: 'Check the marked fields.',
      eName: 'Enter the guest’s name (at least 2 letters).', ePhone: 'Start the number with + and the country code, for example +44 7700 900123.', eLong: 'This text is too long, please shorten it.', dChoose: 'Choose a date.', dPast: 'This date has already passed.', dOrder: 'The return can’t be before the pick-up.', dLong: '365 days at most.', pLow: 'The standard price is {p} per day — you can’t charge less.', pBad: 'Enter the price as a number, for example 120.', pHigh: 'The price is too high.',
      salesTitle: 'My bookings', salesLead: 'Last 90 days', noSales: 'You have no bookings yet.', salesFailed: 'The list was not updated. Check your internet connection.', refresh: 'Refresh', st_pending: 'Waiting for confirmation', st_confirmed: 'Confirmed', st_completed: 'Completed', st_cancelled: 'Cancelled', st_gone: 'Deleted', st_other: 'Status unknown', st_changed: 'Changed', changedNote: 'The booking was changed after the sale was recorded, so the commission does not count. Contact RentUp.', paid: 'Commission paid', unpaid: 'Commission not paid yet', waiting: 'after confirmation',
      pwTitle: 'Change password', pwCurrent: 'Current password', pwNew: 'New password', pwRepeat: 'New password again', pwSave: 'Change', pwSaving: 'Changing…', pwDone: 'Password changed.', pwDiffer: 'The new passwords do not match.', pwWrong: 'The current password is wrong.', pwMaybe: 'No answer came. The password may already have been changed — sign out and try signing in with the new one.'
    },
    ru: {
      title: 'Страница агента', loading: 'Загрузка…', retry: 'Повторить', langs: 'Язык',
      loginTitle: 'Вход для агентов', loginLead: 'Войдите с эл. почтой и паролем, которые вам дал RentUp.', email: 'Эл. почта', password: 'Пароль', signIn: 'Войти', signingIn: 'Вход…', forgot: 'Забыли пароль? Обратитесь в RentUp.', signOut: 'Выйти',
      uidHelp: 'Передайте этот код в офис, если RentUp попросил:', copy: 'Скопировать код', copied: 'Код скопирован.', copyHand: 'Автоматически не скопировалось — выделите код и скопируйте вручную.', offNote: 'Ваш аккаунт отключён: отправить новую бронь нельзя. Здесь видно, что вы продали и что вам выплатили. С вопросами обращайтесь в офис.', oldPage: 'Часть страницы устарела — обновите страницу. Если не поможет, обратитесь в офис.', reloadPage: 'Обновить страницу',
      denied: 'Этот аккаунт не является агентом.', deniedHelp: 'Если он должен им быть, обратитесь в RentUp.', signedAs: 'Вы вошли как', loadError: 'Страница не загрузилась',
      eCred: 'Неверная эл. почта или пароль.', eMany: 'Слишком много попыток — повторите через несколько минут.', eNet: 'Нет подключения к интернету. Проверьте его и повторите.', eDisabled: 'Этот аккаунт отключён.', eTimeout: 'Нет ответа. Проверьте интернет и повторите.', eWeak: 'Новый пароль должен быть не короче 6 символов.', eOther: 'Не получилось. Повторите.',
      navCars: 'Машины', navSales: 'Мои брони', navPassword: 'Пароль', terms: 'Ваша комиссия: {b}% от стандартной суммы и {m}% от всего, что взято сверх неё.',
      start: 'Получение', end: 'Возврат', pickDates: 'Выберите даты — увидите, какие машины свободны и сколько стоят.', day1: '1 день', days: '{n} дн.', perDay: 'в день',
      free: 'Свободна', busy: 'Занята', ask: 'Нужно уточнить', askHelp: '«Нужно уточнить» значит, что свежего календаря нет: отправьте заявку, и RentUp подтвердит.', tier1: '1–6 дней', tier7: '7–29 дней', tier30: '30+ дней', deposit: 'Депозит', season: 'сезонные {p}% уже включены',
      book: 'Забронировать', noPrice: 'Цена этой машины сейчас не подтверждена — обратитесь в RentUp.', noCars: 'Машины не найдены.', listFailed: 'Список машин загрузился не полностью — некоторых может не хватать.',
      back: 'Назад к машинам', formTitle: 'Бронь для гостя', guest: 'Имя гостя', guestPhone: 'Телефон / WhatsApp гостя', phoneHint: '+7 9XX XXX XX XX', pickup: 'Место получения (необязательно)', note: 'Комментарий (необязательно)', daily: 'Цена в день, ₾', dailyHelp: 'Стандартная — {p} в день. Можно взять больше, меньше нельзя.',
      way: 'Где гость вернёт машину?', total: 'Всего гость платит', totalAsk: 'Всего гость платит, без платы за другой город', depositPlus: 'Плюс возвращаемый депозит', wayHome: 'В Тбилиси', wayAway: 'В другом городе', city: 'Город', eCity: 'Укажите город (не менее 2 букв).', wayFee: 'Возврат в другом городе', wayAsk: 'Стоимость возврата в другом городе согласовывается с офисом.', wayApart: 'Эта сумма в комиссию не входит.',
      std: 'Стандартная сумма', sold: 'Гость платит', commission: 'Ваша комиссия', ifConfirmed: 'Комиссия засчитывается, когда RentUp подтвердит бронь.', busyWarn: 'Похоже, на эти даты машина занята. Заявку всё равно можно отправить — но пока не обещайте машину гостю.', askWarn: 'Свежего календаря нет — обещайте машину только после подтверждения RentUp.',
      send: 'Отправить заявку', sending: 'Отправка…', sent: 'Заявка отправлена. RentUp проверит и подтвердит её.', sendFailed: 'Не отправлено. Всё, что вы ввели, сохранилось — повторите.', sendDenied: 'Заявка не принята: офис изменил ваш профиль или отключил его. Обновите страницу и повторите.', availChanged: 'Календарь только что обновился — прочитайте предупреждение выше. Если всё равно хотите, отправьте ещё раз.', leaveAsk: 'Заявка ещё отправляется. Если выйти сейчас, она может не отправиться вовсе. Всё равно выйти?', leftPending: 'Предыдущая заявка могла не отправиться. Войдите снова и проверьте «Мои брони», прежде чем отправлять её ещё раз.', profileBad: 'Ваш профиль агента заполнен не полностью — обратитесь в офис.', staleLists: 'Сейчас не удалось проверить календарь и цену — они могли устареть. Если всё равно хотите, отправьте заявку.', recheck: 'Проверить ещё раз', stillBad: 'Проверили — профиль всё ещё заполнен не полностью.', sendLate: 'Ответа пока нет — слабая связь. Не закрывайте страницу и не выходите: пока она открыта, отправка продолжится, когда связь вернётся. Если её закрыть, заявка может пропасть — проверьте «Мои брони».', sendWaiting: 'Предыдущая заявка ещё ждёт связи. Новую можно отправить только после неё.', lateDone: 'Предыдущая заявка отправлена — смотрите «Мои брони».', termsChanged: 'Условия вашей комиссии изменились. Проверьте и отправьте ещё раз.', priceChanged: 'Цена только что обновилась. Проверьте и отправьте ещё раз.', fixForm: 'Проверьте отмеченные поля.',
      eName: 'Введите имя гостя (не менее 2 букв).', ePhone: 'Начните номер с + и кода страны, например +44 7700 900123.', eLong: 'Текст слишком длинный, сократите его.', dChoose: 'Выберите дату.', dPast: 'Эта дата уже прошла.', dOrder: 'Возврат не может быть раньше получения.', dLong: 'Не более 365 дней.', pLow: 'Стандартная цена — {p} в день, взять меньше нельзя.', pBad: 'Введите цену числом, например 120.', pHigh: 'Слишком высокая цена.',
      salesTitle: 'Мои брони', salesLead: 'Последние 90 дней', noSales: 'Броней пока нет.', salesFailed: 'Список не обновился. Проверьте интернет.', refresh: 'Обновить', st_pending: 'Ждёт подтверждения', st_confirmed: 'Подтверждена', st_completed: 'Завершена', st_cancelled: 'Отменена', st_gone: 'Удалена', st_other: 'Статус неизвестен', st_changed: 'Изменена', changedNote: 'Бронь изменили после записи продажи, поэтому комиссия не засчитывается. Обратитесь в RentUp.', paid: 'Комиссия выплачена', unpaid: 'Комиссия ещё не выплачена', waiting: 'после подтверждения',
      pwTitle: 'Смена пароля', pwCurrent: 'Текущий пароль', pwNew: 'Новый пароль', pwRepeat: 'Новый пароль ещё раз', pwSave: 'Сменить', pwSaving: 'Меняем…', pwDone: 'Пароль изменён.', pwDiffer: 'Новые пароли не совпадают.', pwWrong: 'Текущий пароль неверный.', pwMaybe: 'Ответа нет. Пароль мог уже измениться — выйдите и попробуйте войти с новым паролем.'
    }
  };
  var LANG_NAMES = { ka: 'ქარ', en: 'ENG', ru: 'РУС' };

  /* ── სუფთა ლოგიკა ──────────────────────────────────────────────────── */

  /* Firestore-ის REST პასუხი → ჩვეულებრივი ობიექტი (როგორც booking.js / catalogue.js-ში). */
  function fsValue(v) {
    if (!v || typeof v !== 'object') return v;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('stringValue' in v) return v.stringValue;
    if ('timestampValue' in v) return v.timestampValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('arrayValue' in v) return ((v.arrayValue || {}).values || []).map(fsValue);
    if ('mapValue' in v) return fsFields((v.mapValue || {}).fields);
    return null;
  }
  function fsFields(fields) {
    var out = {};
    Object.keys(fields || {}).forEach(function (k) { out[k] = fsValue(fields[k]); });
    return out;
  }
  function idOf(raw) { return String((raw && raw.name) || '').split('/').pop(); }

  /* რასაც /fleet/ აჩვენებს: ჩაშენებული მანქანები + ცოცხალი დოკუმენტები, დამალულის გარეშე.
     price === null — ბარათი ჩანს, სანდო ფასი კი არ არის (იქაც ასეა). */
  function fleetOf(built, raw) {
    var settings = null, same = Object.create(null), site = Object.create(null), list = [];
    (raw || []).forEach(function (r) { if (idOf(r) === '_settings') settings = fsFields(r.fields); });
    Object.keys(built || {}).forEach(function (slug) { site[B.slugKey(slug)] = slug; });
    (raw || []).forEach(function (r) {
      var id = idOf(r);
      if (!id || id.charAt(0) === '_' || !r.fields) return;
      var d = B.layered(fsFields(r.fields), settings);
      d._slug = id;
      if (!B.hidden(d, settings) && !B.fresh(d, Infinity, settings)) return;   /* ვისაც წესი არ უსმენს */
      (same[B.slugKey(id)] = same[B.slugKey(id)] || []).push(d);
    });
    function priceOn(d, prev) {
      var p1 = Number(d.p1) || 0, p7 = Number(d.p7) || p1, dep = Number(d.dep) || 0;
      return { p1: p1, p7: p7, p30: Number(d.p30) || p7, dep: dep || Number((prev || {}).dep) || 0 };
    }
    /* 'live' — როგორც booking.js-ში: ფასიც და დეპოზიტიც დოკუმენტიდანაა. */
    function sourceOf(d, price) { return Number(d.dep) > 0 || price.dep === 0 ? 'live' : 'built'; }
    Object.keys(built || {}).forEach(function (slug) {
      var c = built[slug], price = { p1: c.p1, p7: c.p7, p30: c.p30, dep: c.dep }, source = 'built';
      var d = B.pick(same[B.slugKey(slug)] || [], settings, slug);
      if (d && B.hidden(d, settings)) return;
      if (d && B.fresh(d, PRICE_MS, settings) && Number(d.p1) > 0) { price = priceOn(d, price); source = sourceOf(d, price); }
      list.push({ slug: slug, name: c.name, year: c.year || '', price: price, source: source });
    });
    Object.keys(same).forEach(function (key) {
      if (site[key]) return;
      var d = B.pick(same[key], settings, undefined);
      if (!B.fresh(d, CARD_MS, settings) || !(Number(d.p1) > 0)) return;
      var price = B.fresh(d, PRICE_MS, settings) ? priceOn(d) : null;
      list.push({ slug: d._slug, name: String(d.name || d._slug), year: d.year > 1900 ? String(d.year) : '', price: price, source: price ? sourceOf(d, price) : 'none' });
    });
    list.sort(function (a, b) { return (a.price ? a.price.p1 : Infinity) - (b.price ? b.price.p1 : Infinity) || (a.slug < b.slug ? -1 : 1); });
    return { list: list, settings: settings };
  }

  /* სხვა ქალაქში დატოვების საფასური — დიალოგის იგივე ფუნქცია, გვერდის უკვე წაკითხული სიიდან. */
  function feeOf(raw) {
    var d = null, settings = null;
    (raw || []).forEach(function (r) { var id = idOf(r); if (id === '_fees') d = fsFields(r.fields); else if (id === '_settings') settings = fsFields(r.fields); });
    return B.oneWayFrom(d, settings, Date.now());
  }

  function validDate(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v || '') && isFinite(Date.parse(v)); }
  function addDays(ymd, n) { return new Date(Date.parse(ymd) + n * DAY).toISOString().slice(0, 10); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* „დაკავებული" — დიალოგის busyFor-ის წესი. „თავისუფალი" კი მხოლოდ მაშინ ითქმის, როცა
     ახალი კალენდარი ყველა ღამეს ფარავს: ჩაუწერელ ღამეზე ვერავინ დაპირდება. */
  function statusOf(raw, slug, start, end, settings) {
    /* ზუსტად availability/{slug}, როგორც დიალოგში: სხვა დაწერილობის კალენდარს ის არ კითხულობს. */
    var cal = null;
    (raw || []).forEach(function (r) { if (idOf(r) === slug) cal = fsFields(r.fields); });
    if (!cal || !B.fresh(cal, PRICE_MS, settings) || !Array.isArray(cal.free)) cal = null;
    var from = cal ? Date.parse(String(cal.from) + 'T00:00:00Z') : NaN;
    if (!isFinite(from) || !validDate(start) || !validDate(end)) return 'ask';
    var last = Date.parse(end > start ? end : addDays(start, 1)), all = true;
    for (var t = Date.parse(start); t < last; t += DAY) {
      var i = Math.round((t - from) / DAY);
      if (i < 0 || i >= cal.free.length) { all = false; continue; }
      if (Number(cal.free[i]) <= 0) return 'busy';
    }
    return all ? 'free' : 'ask';
  }

  function datesError(start, end) {
    var e = {};
    if (!validDate(start)) e.start = 'dChoose'; else if (start < today()) e.start = 'dPast';
    if (!validDate(end)) e.end = 'dChoose';
    else if (validDate(start) && end < start) e.end = 'dOrder';
    else if (validDate(start) && Date.parse(end) - Date.parse(start) > MAX_DAYS * DAY) e.end = 'dLong';
    return e;
  }

  /* დღიური ფასი → თანხა. სეზონიანი თანხა დღეებზე უნაშთოდ არ იყოფა (715 / 7 = 102.14…):
     ნაჩვენები სტანდარტული დღიური ზუსტად სტანდარტულ თანხას ნიშნავს, არა 714.98-ს. */
  function priceOf(q, text) {
    var std = q.rental, stdDaily = M.round2(std / q.days), s = String(text == null ? '' : text).replace(/\s/g, '').replace(',', '.');
    var out = { std: std, stdDaily: stdDaily, daily: 0, sold: 0, error: '' };
    if (!/^\d+(\.\d{1,2})?$/.test(s)) { out.error = 'pBad'; return out; }
    out.daily = Number(s);
    if (out.daily < stdDaily) { out.error = 'pLow'; return out; }
    out.sold = out.daily === stdDaily ? std : M.round2(out.daily * q.days);
    if (out.daily > 100000 || out.sold > 1000000) out.error = 'pHigh';
    return out;
  }

  /* სპარსული/არაბული ციფრები და უხილავი ნიშნები — როგორც booking.js-ის cleanPhone. */
  function cleanPhone(v) {
    return String(v || '').replace(/[\u06F0-\u06F9]/g, function (c) { return c.charCodeAt(0) - 0x06F0; })
      .replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x0660; })
      .replace(/[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g, '').trim();
  }

  /* სტუმარი უმეტესად უცხოელია: კოდის გარეშე ნომერს პანელი ვერავის მიაწერს. 00 → +, შიგნით
     ჰარე და ტირე დასაშვებია. valid — E.164: + და 7–15 ციფრი. */
  function guestPhone(v) {
    var s = cleanPhone(v), bare = s.replace(/[\s().\/\u2010-\u2015-]/g, '');
    if (/^00/.test(bare)) { bare = '+' + bare.slice(2); s = bare; }
    return { text: s.charAt(0) === '+' ? s : bare, valid: /^\+[1-9]\d{6,14}$/.test(bare) };
  }

  /* ორივე დოკუმენტი. ველები — კონტრაქტი: bookings-ის წესი უცვლელია, agentSales-ისა ზუსტია და
     პროფილს და ჯავშანს სიტყვასიტყვით ადარებს — აქ არაფერი „სწორდება". სუფთა ფუნქცია: პროფილს
     `uid` ახლავს, ფორმას `daily`, სერვერის დროის ადგილას SERVER_TIME ნიშანია. */
  var SERVER_TIME = '__SERVER_TIME__';
  /* fee — { known, gel }; ითვლება მხოლოდ მაშინ, როცა form.oneWay === '1'. ქირაში, სტანდარტულ თანხასა
     და საკომისიოში საფასური არ შედის — მხოლოდ იმაში, რასაც სტუმარი იხდის. */
  function buildBatch(profile, car, form, q, id, fee) {
    var price = priceOf(q, form.daily), uid = profile.uid, time = SERVER_TIME;
    if (price.error) throw new Error(price.error);
    var slug = car.slug.length > 80 ? 'any' : car.slug, name = car.name.slice(0, 120);
    var who = ('აგენტი: ' + profile.name + ' — ' + profile.place).replace(/\s+/g, ' ').trim(), note = form.note.trim();
    var away = form.oneWay === '1', gelDue = away && fee && fee.known ? fee.gel : 0;
    var out = {
      id: id,
      booking: {
        uid: uid, carSlug: slug, carName: name, start: q.start, end: q.end, days: q.days,
        dailyRateGel: price.daily, rentalGel: price.sold, depositGel: q.deposit, paymentDueGel: M.round2(price.sold + q.deposit + gelDue),
        currency: 'GEL', status: 'pending', paymentStatus: 'required', created: time,
        name: form.name.trim(), phone: guestPhone(form.phone).text, pickup: form.pickup.trim(), notes: who + (note ? '\n' + note : ''),
        /* `lang` არ იწერება: რისეფშენის ენა სტუმრის ქვეყანაზე არაფერს ამბობს. */
        source: 'site', priceSource: car.source
      },
      sale: {
        uid: uid, agentName: profile.name, agentPlace: profile.place, carSlug: slug, carName: name, start: q.start, end: q.end, days: q.days,
        stdGel: price.std, soldGel: price.sold, basePct: profile.basePct, markupPct: profile.markupPct, created: time
      }
    };
    if (away) {
      out.booking.dropoff = cityOf(form);
      out.booking.oneWay = true;
      out.booking.notes = B.oneWayNotes(who, { city: out.booking.dropoff, known: gelDue > 0, gel: gelDue }, note);
      if (gelDue > 0) out.booking.oneWayGel = gelDue;
    }
    return out;
  }
  function cityOf(form) { return String(form.dropoff || '').replace(/[\u200E\u200F\u061C\u202A-\u202E\u2066-\u2069]/g, '').trim(); }

  /* წესები სახელს, ადგილსა და ორივე პროცენტს პროფილს ადარებს და სიგრძეს ზღუდავს: ნაკლული ან ზედმეტად გრძელი პროფილით გაგზავნა ვერ გაივლის. */
  function complete(p) {
    function text(v, min, max) { return typeof v === 'string' && v.trim().length >= min && v.length <= max; }
    function pct(v) { return typeof v === 'number' && v >= 0 && v <= 100; }
    return !!p && text(p.name, 2, 120) && text(p.place, 1, 160) && pct(p.basePct) && pct(p.markupPct);
  }

  /* შეცდომის კოდი → ტექსტის გასაღები. SDK-ს ინგლისური ტექსტი ეკრანზე არასოდეს გადის. */
  function errKey(err) {
    var c = String((err && err.code) || (err && err.message) || '');
    if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) return 'eCred';
    if (/too-many-requests/.test(c)) return 'eMany';
    if (/user-disabled/.test(c)) return 'eDisabled';
    if (/weak-password/.test(c)) return 'eWeak';
    if (/timeout|deadline-exceeded/.test(c)) return 'eTimeout';
    if (/network|unavailable|offline|dynamically imported|import/i.test(c)) return 'eNet';
    return 'eOther';
  }
  function gel(n) { n = M.round2(n); return (n % 1 ? n.toFixed(2) : String(n)) + ' ₾'; }
  function dmy(v) { return String(v || '').split('-').reverse().join('.'); }
  function emptyForm() { return { slug: '', name: '', phone: '', pickup: '', oneWay: '', dropoff: '', note: '', daily: '', touched: false }; }

  /* ── გვერდი ────────────────────────────────────────────────────────── */
  function createApp(root, ctx) {
    var A = ctx.A, D = ctx.D, db = ctx.db, auth = ctx.auth;
    var S = { lang: savedLang() };
    /* session: პასუხი, რომელიც გასვლის მერე მოვიდა, სხვა აგენტის ეკრანზე არ უნდა დაიხატოს.
       pend: SDK-ს რიგში მდგარი ჩანაწერი. shown: ფიგურა, რომელიც აგენტმა ბოლოს დაინახა. */
    var session = 0, me = null, pend = null, req = null, shown = '', shownStatus = '', salesRun = 0;
    /* listing: მიმდინარე წაკითხვა (ორი ერთდროულად არ ხდება); tried: ბოლო ცდა, ჩავარდნილიც.
       warned: როდის ეთქვა აგენტს, რომ სია ვერ განახლდა.
       kept: გასული აგენტის რიგში დარჩენილი ჩანაწერები; left: ვის უნდა ითქვას ამის შესახებ. */
    var listing = null, tried = 0, warned = 0, kept = {}, left = '';
    reset('boot');

    function reset(view) {
      session += 1; me = null; pend = null; req = null; shown = ''; shownStatus = ''; listing = null; tried = 0; warned = 0;
      S.view = view; S.profile = null; S.off = false; S.email = ''; S.lists = null; S.start = ''; S.end = ''; S.form = emptyForm();
      S.errors = {}; S.msg = null; S.sending = false; S.busy = false; S.checking = false; S.sales = null; S.salesFailed = false;
    }
    function savedLang() {
      try { var l = window.localStorage.getItem(LANG_KEY); if (TEXT[l]) return l; } catch (e) { /* საცავი დაბლოკილია */ }
      return 'ka';
    }
    function t(key, vars) {
      return (TEXT[S.lang][key] || '').replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? String(vars[k]) : m; });
    }
    function daysText(n) { return n === 1 ? t('day1') : t('days', { n: n }); }

    /* ── ავტოპარკი და ფასი ── */
    /* ქეშში დარჩენილ ძველ booking.js-ს `quote` არ აქვს. ფასს თვითონ არ ვითვლით: მეორე ფორმულა
       დიალოგისას ასცდებოდა. გვერდი განახლებას ითხოვს. */
    function priceable() { B = window.FH_BOOKING; return !!B && ['layered', 'fresh', 'hidden', 'pick', 'slugKey', 'quote', 'oneWayFrom', 'oneWayNotes'].every(function (k) { return typeof B[k] === 'function'; }); }
    function fleet() {
      var f = fleetOf(CFG.cars, (S.lists || {}).fleet), prices = {};
      f.list.forEach(function (c) { if (c.price) prices[c.slug] = c.price; });
      window.FH_CFG = { cars: prices, season: CFG.season };   /* აქედან კითხულობს FH_BOOKING.quote */
      return f;
    }
    function current() {
      if (!priceable()) return { car: null, q: null, typed: '', price: null, status: '' };
      var f = fleet(), car = f.list.filter(function (c) { return c.slug === S.form.slug; })[0] || null;
      var ok = !Object.keys(datesError(S.start, S.end)).length;
      var q = car && car.price && ok ? B.quote(car.slug, S.start, S.end) : null;
      if (q && !(q.rental > 0)) q = null;
      var typed = S.form.touched ? S.form.daily : q ? String(M.round2(q.rental / q.days)) : '';
      return { car: car, q: q, typed: typed, price: q ? priceOf(q, typed) : null, fee: S.form.oneWay === '1' ? feeOf((S.lists || {}).fleet) : null,
        status: car && ok ? statusOf(S.lists && S.lists.avail, car.slug, S.start, S.end, f.settings) : '' };
    }
    function figure(c) { return c.q ? [c.car.slug, c.q.start, c.q.end, c.q.rental, c.q.deposit].concat(c.fee ? [c.fee.known ? c.fee.gel : '?'] : []).join('|') : ''; }

    function readList(col) {
      var url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent((CFG.firebase || {}).projectId) + '/databases/(default)/documents/' + col + '?pageSize=300';
      return C.withTimeout(fetch(url).then(function (r) { return r.ok ? r.json() : null; }), WAIT_MS)
        .then(function (j) { return j ? j.documents || [] : null; }, function () { return null; });
    }
    function loadLists() {
      if (listing) return listing;
      var mine = session, old = S.lists;
      tried = Date.now();
      var run = listing = Promise.all([readList('fleet'), readList('availability')]).then(function (a) {
        if (mine !== session) return;
        listing = null;
        /* ჩავარდნილი განახლება კარგ სიას არ შლის; `at` ძველი რჩება და შემდეგ ისევ ვცდით. */
        S.lists = { fleet: a[0] || (old && old.fleet) || null, avail: a[1] || (old && old.avail) || null, failed: !a[0], at: (a[0] && a[1]) || !old ? Date.now() : old.at };
      });
      return run;
    }
    function oldLists() { return !S.lists || S.lists.failed || !S.lists.avail || Date.now() - S.lists.at > VISIT_MS; }
    /* სია ვერ განახლდა: აგენტს ერთხელ ეუბნება და მის ნებაზე ტოვებს. 30 წუთში ან ახალ ფორმაზე — თავიდან. */
    function stale() {
      if (!oldLists() || Date.now() - warned < VISIT_MS) return false;
      warned = Date.now();
      return true;
    }
    /* თავისუფალი → დასაზუსტებელი → დაკავებული: აგენტმა უარესი ჯერ უნდა დაინახოს. */
    function worse(now, was) { var r = ['free', 'ask', 'busy']; return r.indexOf(was) >= 0 && r.indexOf(now) > r.indexOf(was); }

    /* ── შესვლა ── */
    function readProfile() {
      return C.withTimeout(D.getDocFromServer(D.doc(db, 'agents', me.uid)), WAIT_MS).then(function (snap) {
        return snap.exists() ? snap.data() : null;
      }, function (e) { if (e && e.code === 'permission-denied') return null; throw e; });
    }
    function user(u) {
      if (me && pending()) { left = me.uid; if (pend) { pend.late = true; kept[me.uid] = pend; } }
      reset(C.isGuest(u) ? 'login' : 'boot');
      if (C.isGuest(u)) { if (left) S.msg = { key: 'leftPending' }; render(); return Promise.resolve(); }
      me = u; pend = kept[u.uid] || null; render();
      return enter();
    }
    function enter() {
      var mine = session;
      S.view = 'boot'; render();
      return readProfile().then(function (p) {
        if (mine !== session) return;
        if (p && p.active !== true) return switchedOff(p);
        S.profile = p; S.view = p ? 'cars' : 'denied';
        if (p && left === me.uid) { left = ''; S.msg = { key: 'leftPending' }; }
        render();
        if (p) return loadLists().then(function () { if (mine === session) refresh(); });
      }, function (e) { if (mine === session) { S.view = 'error'; S.msg = { key: errKey(e) }; render(); } });
    }
    /* გამორთული აგენტი ვერაფერს ყიდის, მაგრამ უნდა ხედავდეს, რა გაყიდა და რა გადაუხადეს
       (წესებიც ამას აძლევს). ფლოტი და ფორმა მისთვის არ იტვირთება. */
    function switchedOff(p) {
      S.profile = p; S.off = true; S.sending = false; S.busy = false; S.msg = null; S.view = 'sales';
      if (left === me.uid) { left = ''; S.msg = { key: 'leftPending' }; }
      render();
      return loadSales();
    }
    function login(email, password) {
      var mine = session;
      S.email = String(email || ''); S.busy = true; S.msg = null; render();
      return C.withTimeout(A.signInWithEmailAndPassword(auth, S.email.trim(), password), WAIT_MS)
        .catch(function (e) { if (mine !== session) return; S.busy = false; S.msg = { key: errKey(e) }; render(); });
    }
    /* გაგზავნა დაწყებულია ან რიგშია. SDK-ს რიგი მხოლოდ მეხსიერებაშია: დახურული გვერდი მას კარგავს. */
    function pending() { return !!pend || (S.sending && !!me); }
    function signOut() {
      if (pending() && !window.confirm(t('leaveAsk'))) return Promise.resolve();
      return A.signOut(auth).catch(function () { say('eOther'); });
    }
    function changePassword(now, next, again) {
      var mine = session, applying = false, bad = !now || !next ? 'eWeak' : next !== again ? 'pwDiffer' : next.length < 6 ? 'eWeak' : '';
      if (S.busy) return Promise.resolve();
      if (bad) { S.msg = { key: bad }; render(); return Promise.resolve(); }
      S.busy = true; S.msg = null; render();
      return C.withTimeout(A.reauthenticateWithCredential(me, A.EmailAuthProvider.credential(me.email, now))
        .then(function () { applying = true; return A.updatePassword(me, next); }), WAIT_MS)
        .then(function () { return 'pwDone'; }, function (e) { var k = errKey(e); return k === 'eCred' ? 'pwWrong' : k === 'eTimeout' || (applying && k === 'eNet') ? 'pwMaybe' : k; })
        .then(function (key) { if (mine === session) { S.busy = false; S.msg = { key: key }; render(); } });
    }

    /* ── გაგზავნა ── */
    function check(c) {
      var e = datesError(S.start, S.end), f = S.form, phone = guestPhone(f.phone);
      if (Array.from(f.name.trim()).length < 2) e.name = 'eName'; else if (f.name.trim().length > 120) e.name = 'eLong';
      if (!phone.valid || phone.text.length > 32) e.phone = 'ePhone';
      if (f.pickup.trim().length > 160) e.pickup = 'eLong';
      if (f.oneWay === '1') { if (Array.from(cityOf(f)).length < 2) e.dropoff = 'eCity'; else if (cityOf(f).length > 160) e.dropoff = 'eLong'; }
      if (f.note.trim().length > 1500) e.note = 'eLong';
      if (c.price && c.price.error) e.daily = c.price.error;
      return e;
    }
    /* მოთხოვნის თითი: იგივე შიგთავსი — იგივე ნომერი, ე.ი. თავიდან დაჭერა დუბლს ვერ ქმნის. */
    function fingerprint(c) {
      var f = S.form;
      return JSON.stringify([figure(c), c.price && c.price.sold, f.name.trim(), guestPhone(f.phone).text, f.pickup.trim(), f.note.trim()].concat(f.oneWay === '1' ? [cityOf(f)] : []));
    }
    function stop(key) { S.sending = false; S.msg = { key: key }; render(); reveal(); }
    function send() {
      if (S.sending || S.checking || S.off || !priceable() || S.view !== 'form' || !complete(S.profile)) return Promise.resolve();
      var mine = session, before = shown, verdict = shownStatus, c = current();
      if (pend && pend.fp !== fingerprint(c)) { stop('sendWaiting'); return Promise.resolve(); }
      S.errors = check(c); S.msg = null;
      if (Object.keys(S.errors).length) { stop('fixForm'); return Promise.resolve(); }
      if (!c.q) { stop('noPrice'); return Promise.resolve(); }
      S.sending = true; render();
      if (pend) return wait(pend, mine);
      return (oldLists() ? loadLists() : Promise.resolve()).then(function () {
        if (mine !== session) return;
        c = current();
        if (!c.q) { stop('noPrice'); return; }
        /* აგენტმა ღილაკს ერთ თანხაზე დააჭირა — სხვა თანხა ჯერ უნდა დაინახოს. */
        if (figure(c) !== before) { stop('priceChanged'); return; }
        if (worse(c.status, verdict)) { stop('availChanged'); return; }
        S.errors = check(c);
        if (Object.keys(S.errors).length) { stop('fixForm'); return; }
        if (stale()) { stop('staleLists'); return; }
        /* წესები გაყიდვას ამწამინდელ პროფილს ადარებს, ამიტომ ბოლო ნაბიჯი მისი წაკითხვაა. */
        return readProfile().then(function (p) {
          if (mine !== session) return;
          var key = adopt(p);
          if (key !== null) { if (key) stop(key); return; }
          return wait(write(c), mine);
        });
      }).catch(function () { if (mine === session) stop('sendFailed'); });
    }
    /* ოფისმა პროფილი შეავსო: გვერდის განახლება აგენტს სტუმრის მონაცემებს დააკარგვინებდა. */
    function recheck() {
      if (S.busy || S.sending || !S.profile) return Promise.resolve();
      var mine = session;
      S.busy = true; S.msg = null; render();
      return readProfile().then(function (p) {
        if (mine !== session) return;
        S.busy = false;
        if (adopt(p) === '') { if (p && !S.off) say('stillBad'); return; }
        S.msg = null; render();
      }, function (e) { if (mine === session) { S.busy = false; S.msg = { key: errKey(e) }; render(); } });
    }
    /* ახალი პროფილი. null — აგენტს სანახავი არაფერი აქვს; '' — ეკრანი უკვე ამბობს; სხვა — შეტყობინება.
       სახელი და ადგილი უსიტყვოდ ახლდება: მისი საქმე თანხაა. */
    function adopt(p) {
      var o = S.profile;
      if (p && p.active !== true) { switchedOff(p); return ''; }
      S.profile = p;
      if (!p) { S.sending = false; S.view = 'denied'; S.msg = { key: 'sendDenied' }; render(); return ''; }
      if (!complete(p)) { S.sending = false; S.msg = null; render(); return ''; }
      return o.basePct !== p.basePct || o.markupPct !== p.markupPct ? 'termsChanged' : null;
    }
    function write(c) {
      var fp = fingerprint(c);
      if (!req || req.fp !== fp) req = { fp: fp, id: D.doc(D.collection(db, 'bookings')).id };
      var docs = buildBatch(Object.assign({}, S.profile, { uid: me.uid }), c.car, Object.assign({}, S.form, { daily: c.typed }), c.q, req.id, c.fee);
      docs.booking.created = docs.sale.created = D.serverTimestamp();
      var batch = D.writeBatch(db), job = { uid: me.uid, fp: fp, id: req.id, docs: docs, late: false };
      batch.set(D.doc(db, 'bookings', job.id), docs.booking);
      batch.set(D.doc(db, 'agentSales', job.id), docs.sale);
      job.p = batch.commit();
      pend = job;
      job.p.then(function () { settled(job, null); }, function (e) { settled(job, e); });
      return job;
    }
    function wait(job, mine) {
      job.late = false;
      return C.withTimeout(job.p, WAIT_MS).then(function () { if (mine === session) return done(job); }, function (e) {
        if (mine !== session) return;
        /* ვადა ჩავარდნა არ არის: ჩანაწერი SDK-ს რიგშია და კავშირის აღდგენისას თავად წავა. */
        if (e && e.code === 'timeout' && pend === job) { job.late = true; stop('sendLate'); return; }
        return refused(job, e, mine);
      });
    }
    /* რიგი აგენტისაა და არა სესიის: გასვლისა და თავიდან შესვლის მერეც იგივე ჩანაწერია. */
    function settled(job, err) {
      if (pend === job) pend = null;
      if (kept[job.uid] === job) delete kept[job.uid];
      if (!me || me.uid !== job.uid || !S.profile) return;
      if (!job.late) return;                 /* wait() თავად ამბობს */
      if (err) { refused(job, err, session); return; }
      if (fingerprint(current()) === job.fp) { done(job); return; }
      if (S.sales) S.sales = [row(job)].concat(S.sales);   /* ფორმაში უკვე სხვა სტუმარია — არ ვშლით */
      say('lateDone');
    }
    /* უარყოფა: ან ჩანაწერი უკვე მისულია (დასტური დაიკარგა), ან პროცენტი შეიცვალა, ან აგენტი გამორთულია. */
    function refused(job, e, mine) {
      if (!(e && e.code === 'permission-denied')) { stop('sendFailed'); return Promise.resolve(); }
      return C.withTimeout(D.getDocFromServer(D.doc(db, 'agentSales', job.id)), WAIT_MS)
        .then(function (s) { return s.exists(); }, function () { return false; })
        .then(function (there) {
          if (mine !== session) return;
          if (there) return done(job);
          return readProfile().then(function (p) {
            if (mine !== session) return;
            var key = adopt(p);
            if (key !== '') stop(key || 'sendDenied');
          }, function () { if (mine === session) stop('sendDenied'); });
        });
    }
    function row(job) { return { id: job.id, sale: job.docs.sale, status: 'pending', verdict: { counts: false, reason: 'status' }, guest: job.docs.booking.name }; }
    function done(job) {
      req = null;
      S.sending = false; S.form = emptyForm(); S.errors = {}; S.msg = { key: 'sent', ok: true }; S.view = 'sales';
      S.sales = [row(job)].concat(S.sales || []);
      render(); reveal();
      return loadSales();
    }

    /* ── ჩემი ჯავშნები ──
       მხოლოდ uid-ით ვფილტრავთ: თარიღის დამატება Firestore-ის ინდექსს მოითხოვდა. */
    function loadSales() {
      var mine = session, run = ++salesRun, since = Date.now() - SALES_DAYS * DAY;
      return C.withTimeout(D.getDocsFromServer(D.query(D.collection(db, 'agentSales'), D.where('uid', '==', me.uid))).then(function (snap) {
        var rows = snap.docs.map(function (d) { var s = d.data(); return { id: d.id, sale: s, queued: !!(d.metadata && d.metadata.hasPendingWrites), at: Date.parse(C.iso(s.created)) || Date.now() }; })
          .filter(function (r) { return r.at >= since; }).sort(function (a, b) { return b.at - a.at; });
        /* SDK საკუთარ, სერვერამდე ჯერ მიუსვლელ ჩანაწერსაც აბრუნებს, დროის (`created`) გარეშე: ეს
           მოლოდინია და არა შეცვლილი ან წაშლილი ჯავშანი. */
        function waiting(r, guest) { r.status = 'pending'; r.verdict = { counts: false, reason: 'status' }; r.guest = guest; return r; }
        return Promise.all(rows.map(function (r) {
          return D.getDocFromServer(D.doc(db, 'bookings', r.id)).then(function (b) {
            var x = b.exists() ? b.data() : null;
            if (r.queued || (b.metadata && b.metadata.hasPendingWrites) || (x && !r.sale.created && !x.created)) return waiting(r, String((x || {}).name || ''));
            r.status = x ? String(x.status || '') : 'gone'; r.verdict = M.saleCounts(r.sale, x); r.guest = x ? String(x.name || '') : '';
            return r;
            /* არარსებულ დოკუმენტს წესები „უფლება არ არის"-ით პასუხობს: პატრონმა წაშალა. */
          }, function (e) { if (e && e.code === 'permission-denied') { if (r.queued) return waiting(r, ''); r.status = 'gone'; r.verdict = M.saleCounts(r.sale, null); r.guest = ''; return r; } throw e; });
        }));
      }), WAIT_MS).then(function (rows) { if (mine === session && run === salesRun) { S.sales = rows; S.salesFailed = false; } },
        function () { if (mine === session && run === salesRun) S.salesFailed = true; })
        .then(function () { if (mine === session && run === salesRun && S.view === 'sales') render(); });
    }

    /* ── HTML ── */
    function button(act, label, cls, extra) { return '<button type="button" class="btn ' + (cls || '') + '" data-act="' + act + '"' + (extra || '') + '>' + esc(label) + '</button>'; }
    function msgHtml() {
      return '<div data-msg role="status">' + (S.msg ? '<p class="admin-note ' + (/^(sent|lateDone|pwDone|copied)$/.test(S.msg.key) ? 'ok' : S.msg.key === 'loading' ? '' : 'error') + '">' + esc(t(S.msg.key)) + '</p>' : '') + '</div>';
    }
    function field(name, label, attrs, value, help) {
      var bad = S.errors[name], std = bad === 'pLow' ? (current().price || {}).stdDaily : 0;
      var ids = 'ag-err-' + name + (help ? ' ag-help-' + name : '');
      var common = ' name="' + name + '" ' + attrs + ' aria-describedby="' + ids + '"' + (bad ? ' aria-invalid="true"' : '');
      return '<div class="ag-field ag-' + name + '"><label>' + esc(label) + (name === 'note' ? '<textarea rows="2"' + common + '>' + esc(value) + '</textarea>' : '<input' + common + ' value="' + esc(value) + '">') + '</label>' +
        (help ? '<small id="ag-help-' + name + '" data-help="' + name + '">' + esc(help) + '</small>' : '') +
        '<span class="ag-err" id="ag-err-' + name + '" data-err="' + name + '">' + (bad ? esc(t(bad, { p: gel(std) })) : '') + '</span></div>';
    }
    function dates() {
      return '<div class="ag-dates">' + field('start', t('start'), 'type="date" required min="' + today() + '"', S.start) +
        field('end', t('end'), 'type="date" required min="' + (S.start || today()) + '"', S.end) + '</div>';
    }
    function head() {
      var langs = Object.keys(TEXT).map(function (l) { return '<button type="button" class="chip' + (l === S.lang ? ' on' : '') + '" data-lang="' + l + '" lang="' + l + '" aria-pressed="' + (l === S.lang) + '">' + LANG_NAMES[l] + '</button>'; }).join('');
      var nav = S.profile && !S.off ? '<nav class="ag-nav">' + [['cars', 'navCars'], ['sales', 'navSales'], ['password', 'navPassword']].map(function (n) {
        var on = S.view === n[0] || (n[0] === 'cars' && S.view === 'form');
        return '<button type="button" data-act="go" data-view="' + n[0] + '"' + (on ? ' aria-current="page"' : '') + '>' + esc(t(n[1])) + '</button>';
      }).join('') + '</nav>' : '';
      return '<header class="ag-head"><img src="/assets/brand/rentup-wordmark-white.svg" alt="RentUp" width="120" height="31"><div class="ag-langs" role="group" aria-label="' + esc(t('langs')) + '">' + langs + '</div></header>' +
        (S.profile ? '<div class="ag-who"><p><b>' + esc(S.profile.name) + '</b> ' + esc(S.profile.place) + '</p>' + button('out', t('signOut'), 'ghost') + '</div>' : '') + nav;
    }
    function carHtml(c, ok, f) {
      var q = ok && c.price ? B.quote(c.slug, S.start, S.end) : null, st = ok ? statusOf((S.lists || {}).avail, c.slug, S.start, S.end, f.settings) : '', price;
      if (!c.price) price = '<p class="ag-sub">' + esc(t('noPrice')) + '</p>';
      else if (q) {
        price = '<p class="ag-price"><b>' + gel(q.rental) + '</b> ' + esc(daysText(q.days)) + ' · ' + gel(q.rental / q.days) + ' ' + esc(t('perDay')) + '</p>' + (q.seasonGel > 0 ? '<p class="ag-sub">' + esc(t('season', { p: q.seasonPercent })) + '</p>' : '');
      } else price = '<p class="ag-sub">' + [['tier1', c.price.p1], ['tier7', c.price.p7], ['tier30', c.price.p30]].map(function (x) { return '<span>' + esc(t(x[0])) + ': <b>' + gel(x[1]) + '</b></span>'; }).join(' ') + '</p>';
      if (c.price && c.price.dep > 0) price += '<p class="ag-sub">' + esc(t('deposit')) + ': ' + gel(c.price.dep) + '</p>';
      return '<li class="ag-car" data-slug="' + esc(c.slug) + '"><div><h2>' + esc(c.name + (c.year ? ' · ' + c.year : '')) + '</h2>' + price + '</div><div class="ag-side">' +
        (st ? '<span class="ag-pill ' + st + '">' + esc(t(st)) + '</span>' : '') +
        (c.price ? button('book', t('book'), '', ' data-slug="' + esc(c.slug) + '" aria-label="' + esc(t('book') + ': ' + c.name) + '"') : '') + '</div></li>';
    }
    function carsHtml() {
      if (!S.lists) return '<p class="admin-loading">' + esc(t('loading')) + '</p>';
      var f = fleet(), ok = !Object.keys(datesError(S.start, S.end)).length, asks = false;
      var rows = f.list.map(function (c) { var h = carHtml(c, ok, f); if (h.indexOf('ag-pill ask') > 0) asks = true; return h; }).join('');
      return (S.lists.failed ? '<p class="admin-note error">' + esc(t('listFailed')) + '</p>' + button('reload', t('retry'), 'ghost') : '') +
        (ok ? (asks ? '<p class="ag-sub">' + esc(t('askHelp')) + '</p>' : '') : '<p class="ag-sub">' + esc(t('pickDates')) + '</p>') +
        (rows ? '<ul class="ag-list">' + rows + '</ul>' : '<p class="admin-empty">' + esc(t('noCars')) + '</p>');
    }
    function profileNote() { return complete(S.profile) ? '' : '<p class="admin-note error">' + esc(t('profileBad')) + '</p>' + button('recheck', t(S.busy ? 'loading' : 'recheck'), 'ghost', S.busy ? ' disabled' : ''); }
    function previewHtml(known) {
      var c = known || current(), p = c.price, html = '';
      shown = figure(c); shownStatus = c.status;
      if (S.checking) return '<p class="admin-loading">' + esc(t('loading')) + '</p>';
      if (c.status === 'busy' || c.status === 'ask') html += '<p class="ag-warn ' + c.status + '">' + esc(t(c.status + 'Warn')) + '</p>';
      if (!c.car || !c.car.price) return html + '<p class="ag-warn busy">' + esc(t('noPrice')) + '</p>';
      if (!c.q) return html + '<p class="ag-sub">' + esc(t('pickDates')) + '</p>';
      var bad = !!p.error;
      function line(label, value, attr) { return '<div><span>' + esc(label) + '</span><b' + (attr || '') + '>' + value + '</b></div>'; }
      return html + '<div class="ag-sums">' + line(t('std') + ' · ' + daysText(c.q.days), gel(p.std)) + line(t('sold'), bad ? '—' : gel(p.sold)) +
        (c.fee && c.fee.known ? line(t('wayFee'), '+' + gel(c.fee.gel)) : '') +
        '<div class="ag-total"><span>' + esc(t(c.fee && !c.fee.known ? 'totalAsk' : 'total')) + '</span><b data-total>' + (bad ? '—' : gel(p.sold + (c.fee && c.fee.known ? c.fee.gel : 0))) + '</b></div>' +
        (c.q.deposit > 0 ? line(t('depositPlus'), gel(c.q.deposit)) : '') +
        '<div class="ag-com"><span>' + esc(t('commission')) + '</span><b data-commission>' + (bad ? '—' : gel(M.commission(p.std, p.sold, S.profile.basePct, S.profile.markupPct))) + '</b></div></div>' +
        (c.q.seasonGel > 0 ? '<p class="ag-sub">' + esc(t('season', { p: c.q.seasonPercent })) + '</p>' : '') + '<p class="ag-sub">' + esc(t('ifConfirmed')) + '</p>' +
        (c.fee ? '<p class="ag-sub">' + esc(t(c.fee.known ? 'wayApart' : 'wayAsk')) + '</p>' : '');
    }
    function dailyHelp(c) { return c.q ? t('dailyHelp', { p: gel(c.price.stdDaily) }) : ''; }
    function wayHtml(f) {
      return '<fieldset class="ag-way"><legend>' + esc(t('way')) + '</legend>' + [['', 'wayHome'], ['1', 'wayAway']].map(function (w) {
        return '<label><input type="radio" name="oneWay" value="' + w[0] + '"' + (f.oneWay === w[0] ? ' checked' : '') + '> ' + esc(t(w[1])) + '</label>';
      }).join('') + '</fieldset><div data-city' + (f.oneWay === '1' ? '' : ' hidden') + '>' + field('dropoff', t('city'), 'type="text" autocomplete="off" maxlength="160" required', f.dropoff) + '</div>';
    }
    function formHtml() {
      var c = current(), f = S.form;
      return '<button type="button" class="ag-back" data-act="go" data-view="cars">← ' + esc(t('back')) + '</button><h1 tabindex="-1">' + esc(t('formTitle')) + '</h1>' +
        '<p class="ag-chosen">' + esc(c.car ? c.car.name + (c.car.year ? ' · ' + c.car.year : '') : f.slug) + '</p>' + profileNote() +
        '<form data-form="book" novalidate><fieldset' + (S.sending || !complete(S.profile) ? ' disabled' : '') + '>' + dates() +
        field('name', t('guest'), 'type="text" autocomplete="off" maxlength="120" required', f.name) +
        field('phone', t('guestPhone'), 'type="tel" inputmode="tel" autocomplete="off" maxlength="32" required placeholder="' + esc(t('phoneHint')) + '"', f.phone) +
        field('pickup', t('pickup'), 'type="text" autocomplete="off" maxlength="160"', f.pickup) + wayHtml(f) + field('note', t('note'), 'maxlength="1500"', f.note) +
        field('daily', t('daily'), 'type="text" inputmode="decimal" autocomplete="off" maxlength="9" required', c.typed, dailyHelp(c) || ' ') +
        '<div class="ag-preview" data-preview>' + previewHtml(c) + '</div>' + msgHtml() +
        '<button class="btn ag-send" type="submit">' + esc(t(S.sending ? 'sending' : 'send')) + '</button></fieldset></form>';
    }
    function saleHtml(r) {
      var s = r.sale, counts = r.verdict.counts, changed = /^(recreated|amount)$/.test(r.verdict.reason), dead = changed || r.status === 'cancelled' || r.status === 'gone', label = changed ? t('st_changed') : TEXT[S.lang]['st_' + r.status] ? t('st_' + r.status) : t('st_other');
      return '<li class="ag-sale"><div class="ag-top"><h2>' + esc(s.carName) + '</h2><span class="ag-pill ' + (counts ? 'free' : dead ? 'busy' : 'ask') + '">' + esc(label) + '</span></div>' +
        '<p class="ag-sub">' + (r.guest ? esc(r.guest) + ' · ' : '') + esc(dmy(s.start) + ' – ' + dmy(s.end)) + ' · ' + esc(daysText(s.days)) + '</p>' +
        '<div class="ag-sums"><div><span>' + esc(t('std')) + '</span><b>' + gel(s.stdGel) + '</b></div><div><span>' + esc(t('sold')) + '</span><b>' + gel(s.soldGel) + '</b></div>' +
        '<div class="ag-com' + (counts ? '' : ' ag-wait') + '"><span>' + esc(t('commission')) + (counts || dead ? '' : ' · ' + esc(t('waiting'))) + '</span><b data-commission>' + (dead ? '—' : gel(M.commission(s.stdGel, s.soldGel, s.basePct, s.markupPct))) + '</b></div></div>' +
        (changed ? '<p class="ag-warn">' + esc(t('changedNote')) + '</p>' : '') +
        (s.paidAt ? '<p class="ag-paid">✓ ' + esc(t('paid')) + '</p>' : counts ? '<p class="ag-sub">' + esc(t('unpaid')) + '</p>' : '') + '</li>';
    }
    function bodyHtml() {
      var v = S.view, h1 = function (k) { return '<h1 tabindex="-1">' + esc(t(k)) + '</h1>'; };
      function pw(name, label, auto) { return '<label>' + esc(t(label)) + '<input type="password" name="' + name + '" required autocomplete="' + auto + '"' + (S.busy ? ' disabled' : '') + '></label>'; }
      if (v === 'login') {
        return '<section class="admin-login">' + h1('loginTitle') + '<p>' + esc(t('loginLead')) + '</p><form data-form="login"><label>' + esc(t('email')) +
          '<input type="email" name="email" required autocomplete="username" inputmode="email" value="' + esc(S.email) + '"></label>' + pw('password', 'password', 'current-password') + msgHtml() +
          '<button class="btn" type="submit"' + (S.busy ? ' disabled' : '') + '>' + esc(t(S.busy ? 'signingIn' : 'signIn')) + '</button></form><p class="ag-sub">' + esc(t('forgot')) + '</p></section>';
      }
      if (v === 'denied') {
        return '<section class="admin-login">' + h1('denied') + '<p>' + esc(t('signedAs')) + ' <b class="ag-mail">' + esc((me && me.email) || '') + '</b></p><p>' + esc(t('deniedHelp')) + '</p><p>' + esc(t('uidHelp')) + '</p><p><code class="admin-uid" data-uid>' + esc((me && me.uid) || '') + '</code></p>' + button('copy', t('copy'), 'ghost') + msgHtml() + button('out', t('signOut')) + '</section>';
      }
      if (v === 'error') return '<section class="admin-login">' + h1('loadError') + msgHtml() + button('again', t('retry')) + (me ? button('out', t('signOut'), 'ghost') : '') + '</section>';
      if ((v === 'cars' || v === 'form') && !priceable()) return h1('navCars') + '<p class="admin-note error" role="alert">' + esc(t('oldPage')) + '</p>' + button('hard', t('reloadPage'));
      if (v === 'cars') return h1('navCars') + (profileNote() || '<p class="ag-sub">' + esc(t('terms', { b: S.profile.basePct, m: S.profile.markupPct })) + '</p>') + dates() + msgHtml() + '<div data-cars>' + carsHtml() + '</div>';
      if (v === 'form') return formHtml();
      if (v === 'sales') {
        return '<div class="ag-top">' + h1('salesTitle') + button('sales', t('refresh'), 'ghost') + '</div><p class="ag-sub">' + esc(t('salesLead')) + '</p>' + (S.off ? '<p class="admin-note">' + esc(t('offNote')) + '</p>' : '') + msgHtml() +
          (S.salesFailed ? '<p class="admin-note error" role="alert">' + esc(t('salesFailed')) + '</p>' : '') +
          (S.sales ? (S.sales.length ? '<ul class="ag-list">' + S.sales.map(saleHtml).join('') + '</ul>' : '<p class="admin-empty">' + esc(t('noSales')) + '</p>') : S.salesFailed ? '' : '<p class="admin-loading">' + esc(t('loading')) + '</p>');
      }
      if (v === 'password') {
        return '<section class="admin-login">' + h1('pwTitle') + '<form data-form="password"><input type="email" name="email" value="' + esc((me && me.email) || '') + '" autocomplete="username" readonly hidden>' +
          pw('current', 'pwCurrent', 'current-password') + pw('next', 'pwNew', 'new-password') + pw('again', 'pwRepeat', 'new-password') + msgHtml() +
          '<button class="btn" type="submit"' + (S.busy ? ' disabled' : '') + '>' + esc(t(S.busy ? 'pwSaving' : 'pwSave')) + '</button></form></section>';
      }
      return '<h1 class="ag-vh">' + esc(t('title')) + '</h1><p class="admin-loading">' + esc(t('loading')) + '</p>';
    }
    function render() {
      document.documentElement.lang = S.lang;
      document.title = t('title') + ' — RentUp';
      root.innerHTML = head() + '<div class="ag-body">' + bodyHtml() + '</div>';
    }
    /* აკრეფისას ველებს არ ვეხებით — მხოლოდ იმას, რაც მათზეა დამოკიდებული. */
    function refresh(name) {
      if (S.view !== 'cars' && S.view !== 'form') return;
      var box = root.querySelector(S.view === 'cars' ? '[data-cars]' : '[data-preview]');
      if (!box) { render(); return; }
      function put(key, value, prop) { var el = root.querySelector('[name="' + key + '"]'); if (el && el[prop || 'value'] !== value) el[prop || 'value'] = value; }
      if (name === 'start') { put('end', S.end); put('end', S.start || today(), 'min'); }
      if (name) [name].concat(name === 'start' ? ['end'] : [], /start|end/.test(name) ? ['daily'] : [], name === 'oneWay' ? ['dropoff'] : []).forEach(function (k) {
        var err = root.querySelector('[data-err="' + k + '"]'), el = root.querySelector('[name="' + k + '"]');
        if (err) err.textContent = S.errors[k] ? t(S.errors[k]) : '';
        if (el) el.removeAttribute('aria-invalid');
      });
      if (S.view === 'cars') { box.innerHTML = carsHtml(); return; }
      var c = current(), help = root.querySelector('[data-help="daily"]'), low = root.querySelector('[data-err="daily"]');
      box.innerHTML = previewHtml(c);
      var city = root.querySelector('[data-city]');
      if (city) city.hidden = S.form.oneWay !== '1';
      if (!S.form.touched) put('daily', c.typed);
      if (help) help.textContent = dailyHelp(c);
      if (low && c.price && c.price.error) low.textContent = t(c.price.error, { p: gel(c.price.stdDaily) });
    }
    function say(key) {
      S.msg = { key: key };
      var box = root.querySelector('[data-msg]');
      if (box) box.outerHTML = msgHtml(); else render();
    }
    function hush() {
      S.msg = null;
      var box = root.querySelector('[data-msg]');
      if (box) box.textContent = '';
    }
    function reveal() {
      var el = root.querySelector('[aria-invalid="true"]') || root.querySelector('[data-msg]');
      if (!el) return;
      if (el.focus && el.name) el.focus();
      if (el.scrollIntoView) el.scrollIntoView({ block: 'center' });
    }

    /* ── მოქმედებები ── */
    function set(name, value) {
      value = String(value == null ? '' : value);
      delete S.errors[name];
      if (name === 'start' || name === 'end') {
        S[name] = value;
        if (name === 'start' && validDate(value) && (!validDate(S.end) || S.end < value)) S.end = addDays(value, 1);
        delete S.errors.end; delete S.errors.daily;
        var bad = datesError(S.start, S.end);
        if (validDate(S.start) && bad.start) S.errors.start = bad.start;
        if (validDate(S.end) && bad.end) S.errors.end = bad.end;
      } else if (name in S.form) {
        S.form[name] = value;
        if (name === 'daily') S.form.touched = true;
        if (name === 'oneWay') delete S.errors.dropoff;
      }
      if (S.msg && S.msg.key === 'fixForm' && !Object.keys(S.errors).length) {
        hush();
      }
      refresh(name);
    }
    function go(view) {
      if (S.sending || S.busy || (S.off && view !== 'sales')) return Promise.resolve();
      S.view = view; S.msg = null; S.errors = {}; render();
      var h = root.querySelector('h1');
      if (h) { h.focus(); if (window.scrollTo) window.scrollTo(0, 0); }
      if (view === 'cars') return wake();
      return view === 'sales' ? loadSales() : Promise.resolve();
    }
    function open(slug) {
      if (S.sending || S.busy || S.off || !priceable()) return Promise.resolve();
      S.form.slug = slug; S.form.daily = ''; S.form.touched = false;
      S.checking = oldLists();               /* დილის „თავისუფალია" ფორმაში არ უნდა გადმოვიდეს */
      warned = 0;
      var mine = session, opened = go('form');
      if (!S.checking) return opened;
      return loadLists().then(function () { if (mine !== session) return;
        S.checking = false; refresh();
        if (stale()) say('staleLists');
      });
    }
    /* კოპირება ბრაუზერმა შეიძლება აკრძალოს: მაშინ კოდს ვნიშნავთ და ხელით კოპირებას ვთხოვთ. */
    function copy() {
      var mine = session, clip = (window.navigator || {}).clipboard;
      return Promise.resolve().then(function () { return clip.writeText(me.uid); }).then(function () { if (mine === session) say('copied'); }, function () {
        if (mine !== session) return;
        say('copyHand');
        var el = root.querySelector('[data-uid]');
        if (el && window.getSelection) window.getSelection().selectAllChildren(el);
      });
    }
    function lang(l) {
      if (!TEXT[l]) return;
      S.lang = l;
      try { window.localStorage.setItem(LANG_KEY, l); } catch (e) { /* მხოლოდ დამახსოვრება იკარგება */ }
      render();
    }
    function reload() {
      var mine = session, job = loadLists();
      say('loading');                        /* კარგი სია ეკრანზე რჩება, სანამ ახალი მოვა */
      return job.then(function () {
        if (mine !== session) return;
        if (S.msg && S.msg.key === 'loading') hush();
        refresh();
      });
    }
    /* ღია გვერდის განახლება: 30 წუთში ერთი ცდა, ჩავარდნილის ჩათვლით. */
    function wake() {
      if (!S.profile || S.off || S.sending || S.checking || (S.view !== 'cars' && S.view !== 'form') || !S.lists || !oldLists() || Date.now() - tried < VISIT_MS) return Promise.resolve();
      var mine = session;
      return loadLists().then(function () {
        if (mine !== session) return;
        var form = S.view === 'form' && !S.sending && !S.checking, before = shown, verdict = shownStatus;
        if (S.msg && S.msg.key === 'staleLists' && !oldLists()) hush();
        refresh();
        if (!form || !before) return;
        if (shown !== before) say('priceChanged'); else if (worse(shownStatus, verdict)) say('availChanged');
      });
    }
    function watch() { setInterval(function () { if (!document.hidden) wake(); }, 60000); }

    return { state: S, user: user, enter: enter, login: login, signOut: signOut, changePassword: changePassword, set: set, go: go, open: open, send: send,
      lang: lang, copy: copy, reload: reload, recheck: recheck, wake: wake, watch: watch, pending: pending, render: render, previewHtml: previewHtml, loadSales: loadSales };
  }

  window.FH_AGENT = { TEXT: TEXT, fleetOf: fleetOf, statusOf: statusOf, priceOf: priceOf, datesError: datesError, errKey: errKey, createApp: createApp };
  window.FH_AGENT_API = { buildBatch: buildBatch, SERVER_TIME: SERVER_TIME };   /* ტესტებისა და წესების ემულატორისთვის */

  /* ── გაშვება ───────────────────────────────────────────────────────── */
  var root = document.getElementById('agent');
  if (!root) return;
  var app = createApp(root, {});
  app.render();
  root.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act],[data-lang]');
    if (!el || !root.contains(el)) return;
    var act = el.dataset.act;
    if (el.dataset.lang) app.lang(el.dataset.lang);
    else if (act === 'go') app.go(el.dataset.view);
    else if (act === 'book') app.open(el.dataset.slug);
    else if (act === 'out') app.signOut();
    else if (act === 'sales') app.go('sales');
    else if (act === 'reload') app.reload();
    else if (act === 'copy') app.copy();
    else if (act === 'hard') location.reload();
    else if (act === 'recheck') app.recheck();
    else if (act === 'again') { if (app.ready) app.enter(); else location.reload(); }   /* ჩავარდნილ import()-ს ბრაუზერი იმახსოვრებს */
  });
  root.addEventListener('input', function (ev) {
    var f = ev.target, form = f.closest('form');
    if (form && form.dataset.form === 'login' && f.name === 'email') app.state.email = f.value;
    else if (f.name && (!form || form.dataset.form === 'book')) app.set(f.name, f.value);
  });
  root.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target, kind = f.dataset.form;
    if (kind === 'login') app.login(f.elements.email.value, f.elements.password.value);
    else if (kind === 'book') app.send();
    else if (kind === 'password') app.changePassword(f.elements.current.value, f.elements.next.value, f.elements.again.value);
  });
  /* ტექსტს აქ ბრაუზერი წერს თავისი ენით; ჩვენი გაფრთხილება ფორმაში უკვე წერია (sendLate). */
  window.addEventListener('beforeunload', function (ev) { if (app.pending()) { ev.preventDefault(); ev.returnValue = ''; } });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && app.ready) app.wake(); });

  C.withTimeout(C.boot(CFG.firebase, 'agent'), 2 * WAIT_MS).then(function (ctx) {
    var next = createApp(root, ctx);
    next.ready = true;
    next.watch();
    next.state.lang = app.state.lang;
    app = next;
    ctx.A.onAuthStateChanged(ctx.auth, function (u) { next.user(u); });
  }).catch(function (e) { app.state.view = 'error'; app.state.msg = { key: errKey(e) }; app.render(); });
}());
