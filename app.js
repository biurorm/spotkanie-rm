// Strona zapisów: licznik miejsc, zapis przez funkcję w bazie, kalendarz, piksel Meta po zgodzie.
const WERSJA = 'v1';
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

let stan = { miejsca: 35, wolne: 35, otwarte: true };

function pokazLicznik() {
  const { miejsca, wolne, otwarte } = stan;
  const w = Math.max(0, wolne);
  let f, st;
  if (!otwarte) { f = 'Zapisy są zamknięte.'; st = 'Zapisy zamknięte'; }
  else if (w <= 0) { f = 'Miejsca się skończyły, jest lista rezerwowa.'; st = 'Komplet. Zapisz się na listę rezerwową'; }
  else { f = `Na zapis ${w === 1 ? 'zostało' : (slowoMiejsc(w) === 'miejsca' ? 'zostały' : 'zostało')} ${w} ${slowoMiejsc(w)}.`; st = w <= 10 ? 'Ostatnie miejsca' : 'Zapis trwa minutę'; }
  $$('[data-wolne]').forEach((el) => { el.textContent = w; });
  $$('[data-z]').forEach((el) => { el.textContent = `z ${miejsca} na sali`; });
  $$('[data-stan]').forEach((el) => { el.textContent = st; });
  $$('[data-final]').forEach((el) => { el.textContent = f; });
  $$('[data-pasek]').forEach((p) => { p.style.width = Math.round(100 * (miejsca - w) / miejsca) + '%'; });
  $('#wyslij').textContent = (otwarte && w <= 0) ? 'Zapisuję się na listę rezerwową' : 'Rezerwuję miejsce';
  if (!otwarte) { $('#form').style.display = 'none'; }
}

async function odswiez() {
  if (PROBA) return pokazLicznik();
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

function pokazWynik(w, imie) {
  const box = $('#wynik');
  const im = imie.split(' ')[0].replace(/[<>&"]/g, '');
  const teksty = {
    zapisany: `<h3>${im}, masz miejsce.</h3><p>Dzień przed spotkaniem przypomnimy Ci SMS-em. Do zobaczenia 20 stycznia o 17:00 na Werandzie (wejście od 16:45).</p>${kalendarz()}`,
    rezerwa: `<h3>${im}, jesteś na liście rezerwowej.</h3><p>Wszystkie miejsca są zajęte. Gdy ktoś zrezygnuje, zadzwonimy w kolejności zapisów.</p>`,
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
    p_sytuacja: wartosc('sytuacja'), p_kiedy: wartosc('kiedy'), p_mieszkanie: wartosc('mieszkanie'),
    p_zgoda_biuro: $('#zg2').checked, p_zgoda_ekspert: $('#zg3').checked, p_zrodlo: zrodlo(),
  };
  try {
    let w;
    if (PROBA) { w = stan.wolne >= dane.p_osoby ? 'zapisany' : 'rezerwa'; console.log('TRYB PRÓBNY', dane); }
    else {
      const { data, error } = await sb.rpc('spotkanie_zapisz', dane);
      if (error) throw error;
      w = data && data.wynik;
    }
    if (w === 'blad' || !w) throw new Error('blad');
    pokazWynik(w, imie);
    odswiez();
  } catch (err) {
    btn.disabled = false; pokazLicznik();
    blad('Nie udało się zapisać. Spróbuj jeszcze raz albo zadzwoń: 668 169 986.');
  }
});

// przycisk na dole ekranu w telefonie chowa się przy formularzu
const mob = $('#mob');
new IntersectionObserver((w) => { mob.style.display = w[0].isIntersecting ? 'none' : ''; }).observe($('#zapis'));

// piksel Meta tylko po zgodzie
function pixel() {
  if (!C.metaPixel || window.fbq) return;
  /* eslint-disable */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init', C.metaPixel); window.fbq('track', 'PageView');
}
if (C.metaPixel) {
  const z = localStorage.getItem('rm_cookie');
  if (z === 'tak') pixel();
  else if (!z) {
    $('#cookie').style.display = 'block';
    $('#ck-tak').onclick = () => { localStorage.setItem('rm_cookie', 'tak'); $('#cookie').style.display = 'none'; pixel(); };
    $('#ck-nie').onclick = () => { localStorage.setItem('rm_cookie', 'nie'); $('#cookie').style.display = 'none'; };
  }
}

console.log('Spotkania RM', WERSJA, PROBA ? '(tryb próbny)' : '');
odswiez();
