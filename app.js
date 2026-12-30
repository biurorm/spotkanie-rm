// Strona zapisów: licznik miejsc, zapis przez funkcję w bazie, kalendarz, piksel Meta po zgodzie.
const WERSJA = 'v6';
const OTWARTO = Date.now();
const C = window.RM_CONFIG || {};
const sb = (C.supabaseUrl && window.supabase) ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey) : null;
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const PROBA = !sb || location.search.includes('proba');

function slowoMiejsc(n) {
  if (n === 1) return 'miejsce';
  const d = n % 10, s = n % 100;
  return (d >= 2 && d <= 4 && (s < 12 || s > 14)) ? 'miejsca' : 'miejsc';
}

const LICZNIK_OD = 10; // od tylu zajętych miejsc pokazujemy licznik wolnych
let stan = { miejsca: 40, wolne: 40, otwarte: true, rezerwa: 0 };

function osob(n) { const d = n % 10, s = n % 100; return n === 1 ? 'osoba' : (d >= 2 && d <= 4 && (s < 12 || s > 14) ? 'osoby' : 'osób'); }

// sala: 5 rzędów po 8 foteli (2 | 4 | 2), zajęte od przodu i od środka
const RZEDY = 5, LITERY = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const KOLEJ = [3, 4, 2, 5, 1, 6, 0, 7];
function rysujSale(zajete, ty) {
  $$('[data-fotele]').forEach((box) => {
    const stan = {};
    let n = 0;
    for (let r = 0; r < RZEDY; r++) for (const k of KOLEJ) { stan[r * 8 + k] = n < zajete - ty ? 'x' : (n < zajete ? 'ty' : ''); n++; }
    let h = '<div class="litery">' + LITERY.map((l, i) => (i === 2 || i === 6 ? '<span></span>' : '') + `<span>${l}</span>`).join('') + '</div>';
    for (let r = 0; r < RZEDY; r++) {
      h += '<div class="rzad">';
      for (let k = 0; k < 8; k++) {
        if (k === 2 || k === 6) h += '<span></span>';
        const st = stan[r * 8 + k];
        h += `<div class="fotel ${st}" style="--d:${(r * 8 + k) * 0.025}s" title="Rząd ${r + 1}, fotel ${LITERY[k]}"><div class="sz"></div><div class="op">${st === 'x' ? '✕' : (st === 'ty' ? 'TY' : '')}</div></div>`;
      }
      h += '</div>';
    }
    box.innerHTML = h;
  });
}

function pokazLicznik() {
  const { miejsca, wolne, otwarte } = stan;
  const rez = Math.max(0, Number(stan.rezerwa) || 0);
  const w = Math.max(0, wolne);
  const pelna = otwarte && w <= 0;
  // do 10 zapisów strona podaje wielkość sali, bez liczby wolnych i bez rozróżniania foteli
  const cicho = otwarte && !pelna && miejsca - w < LICZNIK_OD;
  let f, st;
  if (!otwarte) { f = 'Zapisy są zamknięte.'; st = 'Zapisy zamknięte'; }
  else if (pelna) {
    f = rez ? `Komplet na sali. Na liście rezerwowej ${rez === 1 ? 'jest' : (osob(rez) === 'osoby' ? 'są' : 'jest')} ${rez} ${osob(rez)}.` : 'Komplet na sali. Lista rezerwowa jest otwarta.';
    st = 'Komplet';
  } else {
    const sl = slowoMiejsc(w);
    f = `Na sali ${sl === 'miejsca' ? 'zostały' : 'zostało'} ${w} ${w === 1 ? 'wolne miejsce' : (sl === 'miejsca' ? 'wolne miejsca' : 'wolnych miejsc')}.`;
    st = w <= 10 ? 'Ostatnie miejsca' : 'Zapis trwa minutę';
  }
  if (cicho) f = `Sala mieści ${miejsca} osób. Wstęp wolny.`;
  // przy komplecie duża liczba pokazuje listę rezerwową
  $$('[data-wolne]').forEach((el) => { el.textContent = pelna ? rez : (cicho ? miejsca : w); });
  $$('[data-etykieta]').forEach((el) => { el.textContent = pelna ? 'na liście rezerwowej' : (cicho ? 'miejsc na sali' : (w === 1 ? 'wolne miejsce' : (slowoMiejsc(w) === 'miejsca' ? 'wolne miejsca' : 'wolnych miejsc'))); });
  $$('[data-z]').forEach((el) => { el.textContent = pelna ? `wszystkie ${miejsca} foteli zajęte` : (cicho ? 'wstęp wolny' : `z ${miejsca} na sali`); });
  $$('[data-stan]').forEach((el) => { el.textContent = st; });
  $$('[data-final]').forEach((el) => { el.textContent = f; });
  $$('[data-sala]').forEach((el) => el.classList.toggle('pelna', pelna));
  $$('[data-cta]').forEach((el) => { if (!el.dataset.pierwotny) el.dataset.pierwotny = el.textContent; el.textContent = pelna ? 'Zapisz się na listę rezerwową' : el.dataset.pierwotny; });
  $$('[data-tytul]').forEach((el) => { el.textContent = pelna ? 'Lista rezerwowa' : 'Zarezerwuj miejsce'; });
  const zajete = Math.min(miejsca, miejsca - w);
  const ty = Math.min(zajete, Number(sessionStorage.getItem('rm_ty') || 0));
  $$('[data-legenda]').forEach((el) => { el.hidden = cicho; });
  rysujSale(cicho ? ty : zajete, ty);
  $('#wyslij').textContent = (otwarte && w <= 0) ? 'Zapisuję się na listę rezerwową' : 'Rezerwuję miejsce';
  if (!otwarte) { $('#form').style.display = 'none'; }
}

async function odswiez() {
  if (PROBA) { const q = new URLSearchParams(location.search).get('wolne'); if (q !== null && !odswiez.raz) { stan.wolne = Number(q); stan.rezerwa = Number(new URLSearchParams(location.search).get('rezerwa') || 0); odswiez.raz = 1; } return pokazLicznik(); }
  try {
    const { data, error } = await sb.rpc('spotkanie_wolne', { p_kod: C.spotkanie });
    if (!error && data) stan = data;
  } catch (e) { /* licznik zostaje domyślny */ }
  pokazLicznik();
}

function zrodlo() {
  const q = new URLSearchParams(location.search);
  const z = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].map((k) => q.get(k)).filter(Boolean).join('/');
  if (z) sessionStorage.setItem('rm_zrodlo', z);
  return sessionStorage.getItem('rm_zrodlo') || (document.referrer ? 'ref:' + new URL(document.referrer).hostname : 'bezposrednio');
}
zrodlo();

const wartosc = (n) => (document.querySelector(`input[name="${n}"]:checked`) || {}).value || '';

function blad(t) { const b = $('#blad'); b.textContent = t; b.style.display = t ? 'block' : 'none'; }

function kalendarz() {
  const f = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const tytul = 'Kredyt hipoteczny: wieczór pytań (Biuro RM Nieruchomości)';
  const miejsce = 'Club Weranda, ul. Wieżowa 21, Elbląg';
  const opis = 'Przynieś ogłoszenie mieszkania, jeśli je masz. Nie dasz rady przyjść? SMS: 668 169 986.';
  const g = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(tytul) +
    '&dates=' + f(C.start) + '/' + f(C.koniec) + '&location=' + encodeURIComponent(miejsce) + '&details=' + encodeURIComponent(opis);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RM Nieruchomosci//Spotkanie//PL', 'BEGIN:VEVENT',
    'UID:' + C.spotkanie + '@rmnieruchomosci.pl', 'DTSTAMP:' + f(Date.now()), 'DTSTART:' + f(C.start), 'DTEND:' + f(C.koniec),
    'SUMMARY:' + tytul, 'LOCATION:' + miejsce.replace(/,/g, '\\,'), 'DESCRIPTION:' + opis.replace(/,/g, '\\,'),
    'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', 'DESCRIPTION:' + tytul, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const ip = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  return `<a class="btn" href="${g}" target="_blank" rel="noopener">Dodaj do Kalendarza Google</a>` +
         `<a class="btn" href="${ip}" download="spotkanie-kredyt.ics">Dodaj do kalendarza w telefonie</a>`;
}

function pokazWynik(w, imie, poz) {
  const box = $('#wynik');
  const im = imie.split(' ')[0].replace(/[<>&"]/g, '');
  const teksty = {
    zapisany: `<h3>${im}, Twój fotel czeka.</h3><p>Dzień przed spotkaniem przypomnimy Ci SMS-em. Do zobaczenia 20 stycznia o 17:00 na Werandzie (wejście od 16:45).</p>${kalendarz()}`,
    rezerwa: `<h3>${im}, ${poz ? `jesteś ${poz}. na liście rezerwowej.` : 'jesteś na liście rezerwowej.'}</h3><p>Wszystkie ${stan.miejsca} foteli są zajęte. Gdy ktoś zrezygnuje, zadzwonimy w kolejności zapisów. Jeśli chętnych będzie więcej, zrobimy drugą edycję, a osoby z listy rezerwowej zaprosimy jako pierwsze.</p>`,
    zamkniete: `<h3>Zapisy są zamknięte.</h3><p>Zostaw numer pod 668 169 986, zaprosimy Cię na kolejne spotkanie.</p>`,
  };
  box.innerHTML = teksty[w];
  $('#form').style.display = 'none';
  box.style.display = 'block';
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (w === 'zapisany' && window.fbq) window.fbq('track', 'CompleteRegistration');
}

$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  blad('');
  // pułapka na boty: ukryte pole wypełnione albo formularz wysłany szybciej niż w 4 s = udajemy sukces, nic nie zapisujemy
  if ($('#www').value || Date.now() - OTWARTO < 4000) return pokazWynik('zapisany', $('#imie').value.trim() || 'Dziękujemy');
  const imie = $('#imie').value.trim();
  const tel = $('#telefon').value.replace(/[^0-9+]/g, '');
  const email = $('#email').value.trim();
  if (imie.length < 3 || !imie.includes(' ')) return blad('Wpisz imię i nazwisko.');
  if (tel.replace('+48', '').length < 9) return blad('Wpisz numer telefonu, przypomnimy Ci SMS-em o spotkaniu.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return blad('Wpisz poprawny adres e-mail.');
  if (!$('#zg1').checked) return blad('Zaznacz pierwszą zgodę, bez niej nie damy rady potwierdzić zapisu.');
  const btn = $('#wyslij'); btn.disabled = true; btn.textContent = 'Zapisuję…';
  const dane = {
    p_kod: C.spotkanie, p_imie: imie, p_telefon: tel, p_email: email, p_osoby: Number(wartosc('osoby') || 1),
    p_sytuacja: wartosc('sytuacja'), p_kiedy: '', p_mieszkanie: '', p_pytanie: $('#pytanie').value.trim(),
    p_zgoda_biuro: $('#zg2').checked, p_zgoda_ekspert: $('#zg3').checked, p_zrodlo: zrodlo(),
  };
  try {
    let w;
    let poz = 0;
    if (PROBA) { w = stan.wolne >= dane.p_osoby ? 'zapisany' : 'rezerwa'; if (w === 'rezerwa') { stan.rezerwa = (stan.rezerwa || 0) + dane.p_osoby; poz = stan.rezerwa; } console.log('TRYB PRÓBNY', dane); }
    else {
      const { data, error } = await sb.rpc('spotkanie_zapisz', dane);
      if (error) throw error;
      w = data && data.wynik;
      poz = (data && data.pozycja) || 0;
    }
    if (w === 'blad' || !w) throw new Error('blad');
    if (w === 'zapisany') {
      sessionStorage.setItem('rm_ty', String(dane.p_osoby));
      if (PROBA) stan.wolne -= dane.p_osoby;
    }
    pokazWynik(w, imie, poz);
    odswiez();
  } catch (err) {
    btn.disabled = false; pokazLicznik();
    blad('Nie udało się zapisać. Spróbuj jeszcze raz albo zadzwoń: 668 169 986.');
  }
});

// plan wieczoru: karty wstają, gdy sekcja wjedzie na ekran
const plan = $('#plan');
if (plan) new IntersectionObserver((w, o) => { if (w[0].isIntersecting) { plan.classList.remove('ukryty'); o.disconnect(); } }, { threshold: 0.25 }).observe(plan);
// karty planu pochylają się za kursorem
if (matchMedia('(hover:hover)').matches) $$('.krok').forEach((k) => {
  k.addEventListener('mousemove', (e) => { const r = k.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; k.style.transform = `rotateX(${14 - y * 18}deg) rotateY(${x * 22}deg) translateZ(10px)`; });
  k.addEventListener('mouseleave', () => { k.style.transform = ''; });
});

// przycisk na dole ekranu w telefonie chowa się przy formularzu i gdy widać przycisk w nagłówku; stoi nad paskiem cookies
const mob = $('#mob'), widac = new Set();
const mobIO = new IntersectionObserver((w) => { w.forEach((x) => (x.isIntersecting ? widac.add(x.target) : widac.delete(x.target))); mob.style.display = widac.size ? 'none' : ''; });
[$('#zapis'), $('.hero .btn')].forEach((el) => mobIO.observe(el));
function mobNadCookie() { const h = $('#cookie').offsetHeight; mob.style.bottom = h ? h + 26 + 'px' : ''; }
addEventListener('resize', mobNadCookie);

// piksel Meta tylko po zgodzie
function pixel() {
  if (!C.metaPixel || window.fbq) return;
  /* eslint-disable */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init', C.metaPixel); window.fbq('track', 'PageView');
}
if (C.metaPixel) {
  const pasek = (widoczny) => { $('#cookie').style.display = widoczny ? 'block' : 'none'; mobNadCookie(); };
  const z = localStorage.getItem('rm_cookie');
  if (z === 'tak') pixel();
  else if (!z) pasek(true);
  $('#ck-tak').onclick = () => { localStorage.setItem('rm_cookie', 'tak'); pasek(false); if (window.fbq) window.fbq('consent', 'grant'); pixel(); };
  $('#ck-nie').onclick = () => {
    localStorage.setItem('rm_cookie', 'nie'); pasek(false);
    if (!window.fbq) return;
    window.fbq('consent', 'revoke');
    ['_fbp', '_fbc'].forEach((n) => ['', '; domain=.rmnieruchomosci.pl'].forEach((d) => { document.cookie = n + '=; Max-Age=0; path=/' + d; }));
  };
  // link w stopce: zmiana zdania w każdej chwili
  $('#ck-zmien').onclick = () => { pasek(true); $('#ck-tak').focus(); };
}

console.log('Spotkania RM', WERSJA, PROBA ? '(tryb próbny)' : '');
odswiez();
