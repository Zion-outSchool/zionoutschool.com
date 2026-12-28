import {expect,it,vi} from "vitest";
import {render,screen} from "@testing-library/react";
import {MemoryRouter} from "react-router-dom";
import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
vi.mock("../../src/platform/portal-config",()=>({portalMode:true,portalPath:"/student-portal",appBase:"/student-portal/word-weaver/"}));
vi.mock("../../src/platform/session",()=>({useSession:()=>({session:null,loading:false,profile:{id:"writer",display_name:"Avery",role:"student"},logout:vi.fn()})}));
import {SignIn} from "../../src/platform/AuthPages";
import {ProfilePage} from "../../src/platform/Community";
function view(children:React.ReactNode){return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>);}
it("uses the school portal instead of exposing a second login or password setup",()=>{
 view(<SignIn/>);
 expect(screen.getByRole("link",{name:/Open student portal/}).getAttribute("href")).toBe("/student-portal");
 expect(screen.queryByLabelText("Student username")).toBeNull();
 expect(screen.queryByRole("button",{name:/Google/})).toBeNull();
});
it("keeps school identity managed by the portal and supports writing-class enrollment",()=>{
 view(<ProfilePage/>);
 expect(screen.getByRole("heading",{name:"Avery"})).toBeTruthy();
 expect(screen.queryByRole("button",{name:"Save profile"})).toBeNull();
 expect(screen.getByRole("heading",{name:"Join a writing classroom"})).toBeTruthy();
});
