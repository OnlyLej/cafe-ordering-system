// lib/i18n.ts
/**
 * Customer-facing text in English and Filipino (Tagalog). Staff and admin screens stay in English.
 * Add a language by adding another object with the same keys. A missing key falls back to English.
 */
export type Lang = "en" | "fil";
export const LANGS: { id: Lang; label: string; short: string }[] = [{ id: "en", label: "English", short: "EN" }, { id: "fil", label: "Filipino", short: "FIL" }];

const en = {
  "nav.menu": "Menu", "nav.reserve": "Reserve", "nav.songs": "Songs", "nav.rewards": "Rewards", "nav.me": "Me",
  "hours.closedToday": "Closed today", "hours.closedWhy": "Closed today · {r}", "hours.openNow": "Open now · until {t}", "hours.opensAt": "Opens today {t}",
  "footer.cash": "Cash only, paid at the counter.", "footer.hours": "Opening hours", "footer.manila": "Manila time", "footer.explore": "Explore",
  "link.menu": "Menu", "link.reserve": "Reserve", "link.waitlist": "Waitlist", "link.songs": "Songs", "link.rewards": "Rewards", "link.account": "My account", "link.status": "Order status", "link.help": "Help center",
  "status.preparing": "Preparing", "status.ready": "Ready", "status.noneKitchen": "No orders in the kitchen", "status.noneReady": "Nothing ready yet", "status.item": "{n} item", "status.items": "{n} items", "status.retry": "Can't reach the kitchen right now. Retrying.",
  "home.reserveCta": "Reserve a table", "home.menuCta": "See the menu", "home.hero": "Reserve a table, pre-order your favorites, earn rewards, and choose the music. All before you walk through the door.",
  "home.everything": "Everything in one place", "home.skip": "Skip the line.", "home.vibe": "Keep the vibe.", "home.how": "How it works", "home.three": "Three steps to your cup", "home.open": "Open",
  "home.f1.t": "Live menu", "home.f1.b": "See what's fresh right now, with sold-out items marked so you never get let down at the counter.",
  "home.f2.t": "Reserve & pre-order", "home.f2.b": "Pick a time, add your order, and get a 6-character code. Your drink is ready when you walk in.",
  "home.f3.t": "Pick the music", "home.f3.b": "Search any song and add it to the room playlist. It plays on its own.",
  "home.f4.t": "Earn rewards", "home.f4.b": "Every cash order earns points toward free drinks and pastries.",
  "home.s1.t": "Reserve", "home.s1.b": "Choose a time and pre-order online.", "home.s2.t": "Arrive", "home.s2.b": "Tell us your code at the counter.", "home.s3.t": "Sip", "home.s3.b": "Pay cash, earn points, request a song.",
  "promo.today": "Today's deal",
  "wait.eyebrow": "Walk-ins welcome", "wait.title1": "Join the", "wait.title2": "waitlist", "wait.intro": "Full right now? Add your name and we'll tell you when your table is ready.",
  "wait.name": "Your name", "wait.phone": "Phone number", "wait.guests": "How many guests?", "wait.join": "Join the waitlist", "wait.none": "No wait right now.", "wait.ahead1": "1 party is ahead of you.", "wait.aheadN": "{n} parties are ahead of you.",
  "wait.place": "Your place in line", "wait.keepOpen": "Keep this page open.", "wait.ready": "Your table is ready", "wait.comeNow": "Please come to the counter now.", "wait.seated": "Enjoy your visit!", "wait.leave": "Leave the list", "wait.done": "Done",
  "wait.privacy": "We only use your number to reach you about this table. Entries disappear after a day.", "wait.closed": "The waitlist is closed", "wait.errName": "Please enter your name", "wait.errPhone": "Please enter a phone number we can reach",
  "fb.title1": "How was your", "fb.title2": "order?", "fb.intro": "Tell us how we did. It takes ten seconds.", "fb.comment": "Anything we should know? (optional)", "fb.send": "Send feedback", "fb.thanks": "Thank you!", "fb.thanksBody": "Your feedback helps us get better every day.",
  "fb.already": "This order was already rated. Thank you!", "fb.notFound": "We couldn't find that order. Check the link on your receipt.", "fb.rate": "Rate {n} out of 5", "fb.rating1": "Not good", "fb.rating3": "Okay", "fb.rating5": "Loved it",
  "lang.label": "Language", "theme.dark": "Switch to dark mode", "theme.light": "Switch to light mode",
};

const fil: Record<keyof typeof en, string> = {
  "nav.menu": "Menu", "nav.reserve": "Reserba", "nav.songs": "Kanta", "nav.rewards": "Gantimpala", "nav.me": "Ako",
  "hours.closedToday": "Sarado ngayon", "hours.closedWhy": "Sarado ngayon · {r}", "hours.openNow": "Bukas na · hanggang {t}", "hours.opensAt": "Magbubukas ngayong {t}",
  "footer.cash": "Cash lang, bayad sa counter.", "footer.hours": "Oras ng bukas", "footer.manila": "Oras sa Maynila", "footer.explore": "Tuklasin",
  "link.menu": "Menu", "link.reserve": "Reserba", "link.waitlist": "Pila", "link.songs": "Kanta", "link.rewards": "Gantimpala", "link.account": "Aking account", "link.status": "Status ng order", "link.help": "Tulong",
  "status.preparing": "Inihahanda", "status.ready": "Handa na", "status.noneKitchen": "Walang order sa kusina", "status.noneReady": "Wala pang handa", "status.item": "{n} item", "status.items": "{n} item", "status.retry": "Hindi maabot ang kusina ngayon. Sinusubukan ulit.",
  "home.reserveCta": "Magpareserba ng mesa", "home.menuCta": "Tingnan ang menu", "home.hero": "Magpareserba ng mesa, mag-pre-order ng paborito mo, kumita ng gantimpala, at pumili ng tugtog. Bago ka pa pumasok sa pinto.",
  "home.everything": "Lahat sa iisang lugar", "home.skip": "Wala nang pila.", "home.vibe": "Dala pa rin ang saya.", "home.how": "Paano ito gumagana", "home.three": "Tatlong hakbang papunta sa kape mo", "home.open": "Buksan",
  "home.f1.t": "Live na menu", "home.f1.b": "Alamin kung ano ang sariwa ngayon. May tanda ang ubos na para hindi ka madismaya sa counter.",
  "home.f2.t": "Reserba at pre-order", "home.f2.b": "Pumili ng oras, idagdag ang order mo, at kunin ang 6-na-letrang code. Handa na ang inumin mo pagdating mo.",
  "home.f3.t": "Ikaw ang pumili ng tugtog", "home.f3.b": "Maghanap ng kahit anong kanta at idagdag sa playlist ng cafe. Kusa itong tutugtog.",
  "home.f4.t": "Kumita ng gantimpala", "home.f4.b": "Bawat cash na order ay may puntos para sa libreng inumin at pastry.",
  "home.s1.t": "Magreserba", "home.s1.b": "Pumili ng oras at mag-pre-order online.", "home.s2.t": "Dumating", "home.s2.b": "Sabihin ang code mo sa counter.", "home.s3.t": "Magsaya", "home.s3.b": "Magbayad ng cash, kumita ng puntos, at mag-request ng kanta.",
  "promo.today": "Promo ngayon",
  "wait.eyebrow": "Tanggap ang walk-in", "wait.title1": "Sumali sa", "wait.title2": "pila", "wait.intro": "Puno ngayon? Ilagay ang pangalan mo at sasabihan ka namin kapag handa na ang mesa.",
  "wait.name": "Pangalan mo", "wait.phone": "Numero ng telepono", "wait.guests": "Ilan kayo?", "wait.join": "Sumali sa pila", "wait.none": "Walang pila ngayon.", "wait.ahead1": "May 1 grupo bago sa iyo.", "wait.aheadN": "May {n} grupo bago sa iyo.",
  "wait.place": "Pwesto mo sa pila", "wait.keepOpen": "Iwanang bukas ang page na ito.", "wait.ready": "Handa na ang mesa mo", "wait.comeNow": "Pumunta na po sa counter.", "wait.seated": "Sulitin ang pagbisita!", "wait.leave": "Umalis sa pila", "wait.done": "Tapos na",
  "wait.privacy": "Gagamitin lang namin ang numero mo para sabihan ka tungkol sa mesa. Buburahin ang entry pagkalipas ng isang araw.", "wait.closed": "Sarado ang pila", "wait.errName": "Pakilagay ang pangalan mo", "wait.errPhone": "Pakilagay ang numerong matatawagan namin",
  "fb.title1": "Kumusta ang", "fb.title2": "order mo?", "fb.intro": "Sabihin kung paano kami nagawa. Sampung segundo lang.", "fb.comment": "May gusto ka bang sabihin? (opsyonal)", "fb.send": "Ipadala ang feedback", "fb.thanks": "Salamat!", "fb.thanksBody": "Nakakatulong ang feedback mo para gumaling kami araw-araw.",
  "fb.already": "Na-rate na ang order na ito. Salamat!", "fb.notFound": "Hindi namin makita ang order. Tingnan ang link sa resibo mo.", "fb.rate": "Rating: {n} sa 5", "fb.rating1": "Hindi maganda", "fb.rating3": "Okay lang", "fb.rating5": "Gustong-gusto",
  "lang.label": "Wika", "theme.dark": "Lumipat sa dark mode", "theme.light": "Lumipat sa light mode",
};

export type Key = keyof typeof en;
export const DICT: Record<Lang, Record<Key, string>> = { en, fil };

export function translate(lang: Lang, key: Key, vars?: Record<string, string | number>) {
  let s = DICT[lang][key] ?? en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}
