UNIVERSAL MINECRAFT SERVER BOT

This first version supports Pterodactyl and Pelican Client APIs (compatible routes).
It supports multiple Minecraft Java/Bedrock servers, auto-wake, status checks,
Discord webhook notifications, and console commands: status, check, test, servers,
help, stop.

No single API works with every host. Hosts without these compatible APIs need
their own adapter. AMP, Aternos, Minehut and other non-compatible providers are
not included in this first version. It does not bypass Cloudflare, CAPTCHA, host
limits or access controls.

SETUP
1. Copy config.example.json to config.json.
2. Fill in each server's panel_url (base URL only), server_id and Client API key.
3. Set provider to pterodactyl or pelican.
4. Add your Discord webhook URL.
5. Run: npm install && npm start

Wispbyte startup: npm install && npm start
Keep config.json private; it contains secrets.
