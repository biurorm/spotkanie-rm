// Strona zapisów na spotkania biura. Baza Supabase ta sama co Zadania RM.
// Klucz anon jest publiczny z założenia, dane chronią reguły RLS z pliku setup.sql.
window.RM_CONFIG = {
  supabaseUrl: 'https://wheargbhjhgeccyuphwk.supabase.co',
  supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndoZWFyZ2JoamhnZWNjeXVwaHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxOTEwNjIsImV4cCI6MjEwNTc2NzA2Mn0.oyhfar7n0-Rd_M-9t0e0gWvK5_cNeHA6NMEpi6iE36Q',
  spotkanie: 'kredyt-2027-01',        // kod wydarzenia z tabeli spotkania
  start: '2027-01-20T17:00:00+01:00',  // do kalendarza; zmień razem z datą w index.html i w bazie
  koniec: '2027-01-20T19:00:00+01:00',
  metaPixel: '1686041022234729'                         // ID piksela Meta; pusty = piksel wyłączony
};
