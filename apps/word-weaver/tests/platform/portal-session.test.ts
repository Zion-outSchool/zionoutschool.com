import { beforeEach, afterEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
const mocks=vi.hoisted(()=>({ source:vi.fn(),signOut:vi.fn(),invoke:vi.fn(),current:vi.fn(),set:vi.fn(),stop:vi.fn() }));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>({auth:{getSession:mocks.source,stopAutoRefresh:mocks.stop,signOut:mocks.signOut}})}));
import {connectPortal} from "../../src/platform/portal-session";
const writing=()=>({auth:{getSession:mocks.current,setSession:mocks.set,signOut:mocks.signOut},functions:{invoke:mocks.invoke}}) as unknown as SupabaseClient;
beforeEach(()=>{
 vi.resetAllMocks();vi.useFakeTimers();
 mocks.source.mockResolvedValue({data:{session:{user:{id:"school-user"},access_token:"school-access"}},error:null});
 mocks.current.mockResolvedValue({data:{session:null}});
 mocks.signOut.mockResolvedValue({error:null});mocks.set.mockResolvedValue({error:null});
 mocks.invoke.mockResolvedValue({data:{userId:"school-user",session:{access_token:"writing-access",refresh_token:"writing-refresh"}},error:null});
});
afterEach(()=>vi.useRealTimers());
it("uses the school proof in a request body and installs only the verified writing session",async()=>{
 const verified=vi.fn(),bridge=connectPortal(writing(),vi.fn(),verified);
 await bridge.ready;
 expect(mocks.invoke).toHaveBeenCalledWith("portal-auth",{body:{portalToken:"school-access"}});
 expect(mocks.set).toHaveBeenCalledWith({access_token:"writing-access",refresh_token:"writing-refresh"});
 expect(verified).toHaveBeenCalledOnce();bridge.stop();
});
it("clears a previous writing session when the school session is absent",async()=>{
 mocks.source.mockResolvedValue({data:{session:null}});
 const bridge=connectPortal(writing(),vi.fn());await bridge.ready;
 expect(mocks.signOut).toHaveBeenCalledWith({scope:"local"});expect(mocks.invoke).not.toHaveBeenCalled();bridge.stop();
});
it("does not treat a signed-out visitor as an expired school login on the next timer",async()=>{
 mocks.source.mockResolvedValue({data:{session:null}});
 const failed=vi.fn(),bridge=connectPortal(writing(),failed);await bridge.ready;
 await vi.advanceTimersByTimeAsync(60000);
 expect(failed).not.toHaveBeenCalled();expect(mocks.invoke).not.toHaveBeenCalled();bridge.stop();
});
it("does not accept a response for a different school identity",async()=>{
 mocks.invoke.mockResolvedValue({data:{userId:"other-user"},error:null});
 const bridge=connectPortal(writing(),vi.fn());
 await expect(bridge.ready).rejects.toThrow(/identity changed/);
 expect(mocks.set).not.toHaveBeenCalled();expect(mocks.signOut).toHaveBeenCalled();bridge.stop();
});
it("renews permissions periodically and stops all later renewals on cleanup",async()=>{
 const bridge=connectPortal(writing(),vi.fn());await bridge.ready;
 await vi.advanceTimersByTimeAsync(30000);expect(mocks.invoke).toHaveBeenCalledTimes(2);
 bridge.stop();await vi.advanceTimersByTimeAsync(60000);expect(mocks.invoke).toHaveBeenCalledTimes(2);
});
it("ignores credentials from a request that finishes after leaving the application",async()=>{
 let complete!:(value:unknown)=>void;
 mocks.invoke.mockReturnValue(new Promise(resolve=>{complete=resolve;}));
 const bridge=connectPortal(writing(),vi.fn());
 await vi.advanceTimersByTimeAsync(0);bridge.stop();
 complete({data:{userId:"school-user",session:{access_token:"late",refresh_token:"late"}},error:null});
 await bridge.ready;expect(mocks.set).not.toHaveBeenCalled();
});
