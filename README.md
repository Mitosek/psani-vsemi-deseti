# Psaní všemi deseti

Trenažér psaní všemi deseti v češtině: minutový test, žebříček, denní série a tmavý režim; skupiny písmen po třech úrovních, které se postupně odemykají, diakritika, čísla, speciální znaky a na konec dlouhý text.

**Spustit:** https://mitosek.github.io/psani-vsemi-deseti/

- Ve Windows si zapni klávesnici Čeština (QWERTZ).
- Každý si založí účet se jménem a heslem. Bez nastavení zůstává jen v jeho prohlížeči.

## Účty přes internet

1. Na https://console.firebase.google.com založ projekt (zdarma, Analytics není potřeba).
2. Authentication → Sign-in method → zapni Email/Password.
3. Realtime Database → Create Database (Evropa, locked mode). Do záložky Rules vlož obsah `database.rules.json`.
4. Do `config.js` doplň Web API Key (Project settings) a adresu databáze.

Bez instalace a bez závislostí, stačí otevřít `index.html`. Texty lekcí jsou v `lessons.js`, kontrola: `node test.js`.
