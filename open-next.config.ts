import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// No incremental cache: every page is either fully static or rendered in the browser
// (the admin only talks to the API from the client).
export default defineCloudflareConfig({});
