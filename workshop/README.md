# Workshop signup

Registration is closed. The Vercel function at `/api/workshop/signup` returns HTTP 410 for POST requests without reading submissions or forwarding them to Zapier. It still answers preflight requests from the original workshop sites so their browsers can read the closure response. The shared sales form is unchanged.

```sh
npm run test:workshop
```
