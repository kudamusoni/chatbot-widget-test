# widget-test-site

Auction-house test site for validating the widget on regular pages and on a Vue application that changes salerooms without reloading.

## Pages
- `index.html`
- `browse-auctions.html`
- `sell-an-item.html`
- `about.html`
- `contact.html`
- `visit-us.html`
- `items/*.html` item detail pages

## Run the configurable test site

From this directory, run:

```bash
npm ci
npm run dev
```

From the parent `chatbot-widget-test` directory, the equivalent is `npm --prefix widget-test-site run dev`. The runner uses Python 3 and builds the Vue application before serving it.

You can try saleroom navigation straight away. Open **Change test client**, paste a Client ID from **Website Access** in the matching Zivo environment, and click **Load chatbot**. The browser keeps the selected ID across pages. To save named presets or customise the route list, copy `widget-test.local.example.json` to `widget-test.local.json` and restart after editing it.

Open http://localhost:8090 and use **Change test client** to open the setup page. Choose a configured client and return to the page you were testing. The choice persists across pages in this browser. Every page uses the selected client's widget configuration. The sample expects the widget dev server on port 5174 and the API on port 8080. Register the test-site origin with each client if local origin checking is enabled.

To use a local hostname, add `127.0.0.1 widget-test.chatbot.local` to `/etc/hosts` and open `http://widget-test.chatbot.local:8090/`. For the port-free URL, configure your local HTTP reverse proxy to listen on loopback port 80 for `widget-test.chatbot.local` and forward requests to `http://127.0.0.1:8090`. Add the exact origin you use, including the port if present, under **Website Access** for the client being tested. The saleroom paths still follow that hostname, for example `/locations/cheshire/`.

For a staging test run, make a separate config from `widget-test.stage.example.json` with staging fixture clients. The browser needs access to the protected staging hosts, and the staging client and API must allow the test-site origin. Run `npm run dev:stage` from this directory. The launcher rejects production endpoints for both environments and listens on loopback. The protected hosted staging site keeps its existing publication and configuration flow.

The hosted production test site at `https://test.zivo.one/` uses the production widget/API and the production test workspace **Adam Partridge Demo** (`01a1643e-4a50-7363-9b69-8985ac06f188`). Its banner and `/client.html` switcher must only point at authorised workspaces with `https://test.zivo.one` allowed; do not use live customer workspaces for synthetic submissions. The production image serves the Vue saleroom app and the legacy test pages with production endpoints only.

For a multi-location client, configure **Manage in Zivo** on each deployment with the same website origin and distinct rules, for example `/locations/stoke/*` and `/locations/cheshire/*`. The auction catalogue, lot details, salerooms, About and Contact pages are a Vue 3 application using Vue Router. The example includes Stoke, Cheshire, Macclesfield and Liverpool. Use the exact paths configured in Zivo for the client you are testing. Its navigation and page content update when you change salerooms, while the site shell and widget stay mounted. Use **Home** for the unmatched path and the browser’s Back button to check route restoration.

The current widget keeps its original session and routing context on those no-reload transitions. To compare which locations new conversations get, open each route directly in a fresh private browser session. For a single-session test, start at one saleroom, navigate to another using the fixture links, and confirm the URL changes while the conversation remains open.

An optional `deployment_id` on a client profile can exercise an existing website-code installation. Leave it out to test the shared script and path routing.

## Quick QA checks
1. Navigate every top-level page and confirm widget availability.
2. Use Browse filters (category, era, price) and confirm item cards update.
3. Open several item pages and ask authenticity/value questions via widget.
4. Test valuation intents from `sell-an-item.html` prompts.
5. Confirm status panel shows URL and timestamp on each page.
