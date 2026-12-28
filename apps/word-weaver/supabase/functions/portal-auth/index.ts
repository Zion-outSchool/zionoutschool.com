import { endpoint } from "../_shared/http.ts";
import { portalBridge } from "../_shared/portal-bridge.ts";
Deno.serve(endpoint(portalBridge));
