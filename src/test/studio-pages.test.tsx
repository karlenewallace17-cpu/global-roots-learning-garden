import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  type AnyRoute,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { supabaseMocks as mocks } from "./supabase-mock";
import { competency, contentItem, investigations, levels } from "./fixtures";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signOut: mocks.signOut, getUser: mocks.getUser }, from: mocks.from },
}));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess }, Toaster: () => null }));

import { competenciesQuery } from "@/lib/competencies";
import { contentQuery, integrationsQuery, myAccessQuery, structureQuery, teamQuery, type AppRole } from "@/lib/curriculum";
import { Route as CalendarRoute } from "@/routes/_authenticated/calendar";
import { Route as ContentRoute } from "@/routes/_authenticated/content";
import { Route as DashboardRoute } from "@/routes/_authenticated/dashboard";
import { Route as IntegrationsRoute } from "@/routes/_authenticated/integrations";
import { Route as ReviewRoute } from "@/routes/_authenticated/review";
import { Route as RubricRoute } from "@/routes/_authenticated/rubric";
import { Route as StructureRoute } from "@/routes/_authenticated/structure";
import { Route as TeamRoute } from "@/routes/_authenticated/team";
import { Route as TransferRoute } from "@/routes/_authenticated/transfer";

const domains = Array.from({ length: 20 }, (_, k) => ({ number: k + 1, name: k === 0 ? "Language" : null, description: null }));
const allInvestigations = [
  ...investigations,
  ...Array.from({ length: 10 }, (_, k) => ({ number: k + 3, title: null, description: null, term_number: Math.floor((k + 2) / 4) + 1, start_week: (k + 2) * 3 + 1, end_week: (k + 3) * 3 })),
];

function seeded(roles: AppRole[], extra: (c: QueryClient) => void = () => undefined) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(myAccessQuery.queryKey, { userId: "u1", email: "me@example.org", roles, profile: null, schools: [], licenceEnded: false });
  client.setQueryData(structureQuery.queryKey, { levels, investigations: allInvestigations, domains });
  client.setQueryData(competenciesQuery.queryKey, [
    competency({ id: "c-1", identifier: "EXP-001", week_number: 1 }),
    competency({ id: "c-2", identifier: "EXP-002", week_number: 1, status: "in_review" }),
  ]);
  client.setQueryData(contentQuery.queryKey, [
    contentItem({ id: "w1", title: "Waves week", week_number: 1, status: "in_review" }),
    contentItem({ id: "d1", title: "Monday waves", content_type: "daily_plan", week_number: 1, env: { day: 1, fields: { objective: "o" } } }),
    contentItem({ id: "s1", title: "Float or sink", content_type: "stem_activity", week_number: 2, env: { lang: "es" } }),
    contentItem({ id: "r1", title: "Sea song", content_type: "resource", week_number: 2, env: { fields: { url: "https://example.org/song" } } }),
  ]);
  client.setQueryData(integrationsQuery.queryKey, [
    { id: "t3", name: "Base44", website: null, status: "not_connected", notes: null },
    { id: "t2", name: "LearnJamaica", website: "https://learnjamaica.org", status: "not_connected", notes: null },
    { id: "t1", name: "KELO Skill Racer", website: "https://keloskillracer.com", status: "planned", notes: null },
  ]);
  extra(client);
  return client;
}

const NAV_PATHS = ["/dashboard", "/calendar", "/content", "/competencies", "/rubric", "/review", "/transfer", "/structure", "/integrations", "/team", "/auth"];

function renderPage(route: AnyRoute, path: string, client: QueryClient, initial = path) {
  const Component = route.options.component;
  if (!Component) throw new Error("route has no component");
  const root = createRootRoute({ component: Outlet });
  const children = NAV_PATHS.map((p) => createRoute({ getParentRoute: () => root, path: p, component: p === path ? Component : () => <p>{p} page</p> }));
  const router = createRouter({ routeTree: root.addChildren(children), history: createMemoryHistory({ initialEntries: [initial] }) });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("studio navigation", () => {
  it("shows the Team link only to administrators", async () => {
    renderPage(DashboardRoute, "/dashboard", seeded(["editor"]));
    const nav = await screen.findByRole("navigation", { name: "Studio" });
    expect(within(nav).getByRole("link", { name: "Calendar" })).toHaveAttribute("href", "/calendar");
    expect(within(nav).getByRole("link", { name: "Resources" })).toHaveAttribute("href", "/content?group=library");
    expect(within(nav).queryByRole("link", { name: "Team" })).not.toBeInTheDocument();
    cleanup();
    renderPage(DashboardRoute, "/dashboard", seeded(["admin"]));
    expect(within(await screen.findByRole("navigation", { name: "Studio" })).getByRole("link", { name: "Team" })).toBeInTheDocument();
  });

  it("keeps new pages closed to accounts without a role", async () => {
    renderPage(CalendarRoute, "/calendar", seeded([]));
    expect(await screen.findByText(/waiting for an administrator/i)).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Studio" })).not.toBeInTheDocument();
  });
});

describe("dashboard progress", () => {
  it("adds objective, activity, resource and plan progress", async () => {
    renderPage(DashboardRoute, "/dashboard", seeded(["admin"]));
    expect(await screen.findByText("2/12")).toBeInTheDocument();
    expect(screen.getByText(/1 in Spanish|0 in Spanish/)).toBeInTheDocument();
    expect(screen.getByText("1/20 · 2/12")).toBeInTheDocument();
    expect(screen.getAllByText(/weekly plans 0\/36 English, 0\/36 Spanish/)).toHaveLength(3);
  });
});

describe("content library", () => {
  it("lists only the requested group, with links for resources", async () => {
    renderPage(ContentRoute, "/content", seeded(["editor"]), "/content?group=library");
    expect(await screen.findByText("Sea song")).toBeInTheDocument();
    expect(screen.queryByText("Waves week")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open resource/ })).toHaveAttribute("href", "https://example.org/song");
  });

  it("offers editors a Spanish version, but not reviewers", async () => {
    renderPage(ContentRoute, "/content", seeded(["editor"]), "/content?group=plans");
    expect(await screen.findByText("Waves week")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Spanish version/ })).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Add item/ })).toBeInTheDocument();
    cleanup();
    renderPage(ContentRoute, "/content", seeded(["reviewer"]), "/content?group=plans");
    expect(await screen.findByText("Waves week")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Spanish version/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add item/ })).not.toBeInTheDocument();
  });

  it("filters by language", async () => {
    const user = userEvent.setup();
    renderPage(ContentRoute, "/content", seeded(["editor"]), "/content?group=activities");
    expect(await screen.findByText("Float or sink")).toBeInTheDocument();
    expect(screen.getByText("Español")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Search content"), "zzz");
    expect(screen.getByText("Nothing here yet")).toBeInTheDocument();
  });
});

describe("content editor", () => {
  it("blocks a duplicate activity in the same level, week and language without saving", async () => {
    const insert = vi.fn();
    mocks.from.mockReturnValue({ insert });
    const user = userEvent.setup();
    const client = seeded(["editor"]);
    client.setQueryData(contentQuery.queryKey, [
      contentItem({ id: "s2", title: "Shell sorting", content_type: "stem_activity", week_number: 2 }),
    ]);
    renderPage(CalendarRoute, "/calendar", client);
    await user.click(await screen.findByRole("button", { name: "Open week 2" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "STEM activity" }));
    const form = (await screen.findAllByRole("dialog")).at(-1);
    if (!form) throw new Error("no form");
    expect(within(form).getByText("New STEM activity")).toBeInTheDocument();
    await user.type(within(form).getByLabelText("Title"), "  shell  SORTING ");
    await user.type(within(form).getByLabelText("Learning goal *"), "Compare sizes");
    await user.type(within(form).getByLabelText("Steps *"), "Sort");
    await user.click(within(form).getByRole("button", { name: "Add as draft" }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith(expect.stringContaining('duplicate "Shell sorting"')));
    expect(insert).not.toHaveBeenCalled();
  });

  it("saves a valid new daily plan as a draft with its day and language", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ insert });
    const user = userEvent.setup();
    renderPage(CalendarRoute, "/calendar", seeded(["editor"]));
    await user.click(await screen.findByRole("button", { name: "Open week 2" }));
    const sheet = await screen.findByRole("dialog");
    // Weekly plan slot first, then Monday–Friday.
    await user.click(within(sheet).getAllByRole("button", { name: /Write/ })[2] ?? document.body);
    const form = (await screen.findAllByRole("dialog")).at(-1);
    if (!form) throw new Error("no form");
    await user.type(within(form).getByLabelText("Title"), "Tuesday shells");
    await user.type(within(form).getByLabelText("Objective *"), "Sort shells by size");
    await user.click(within(form).getByRole("button", { name: "Add as draft" }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    const payload = insert.mock.calls[0]?.[0];
    expect(payload).toMatchObject({ content_type: "daily_plan", week_number: 2, investigation_number: 1, title: "Tuesday shells" });
    expect(JSON.parse(payload.body)).toMatchObject({ lang: "en", day: 2, fields: { objective: "Sort shells by size" } });
  });
});

describe("calendar", () => {
  it("shows all 36 weeks across 3 terms and 12 investigations", async () => {
    renderPage(CalendarRoute, "/calendar", seeded(["reviewer"]));
    expect(await screen.findByRole("button", { name: "Open week 36" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Open week \d+/ })).toHaveLength(36);
    expect(screen.getByText("Investigation 1: Our Island")).toBeInTheDocument();
    expect(screen.getByText("Investigation 12")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open week 1" })).toHaveTextContent("1/5 daily plans");
  });
});

describe("revisit weeks in the calendar", () => {
  it("counts and lists competencies revisited in a week", async () => {
    const user = userEvent.setup();
    const client = seeded(["reviewer"]);
    client.setQueryData(competenciesQuery.queryKey, [
      competency({ id: "c-9", identifier: "EXP-009", week_number: 1, competency_week_mappings: [
        { id: "m-1", competency_id: "c-9", investigation_number: 2, week_number: 5, mapping_type: "assess", note: "End of unit", created_by: null, created_at: "" },
      ] }),
    ]);
    renderPage(CalendarRoute, "/calendar", client);
    expect(await screen.findByRole("button", { name: "Open week 5" })).toHaveTextContent("0 competencies + 1 revisited");
    await user.click(screen.getByRole("button", { name: "Open week 5" }));
    expect(await screen.findByText(/Assess from week 1: End of unit/)).toBeInTheDocument();
  });
});

describe("BrightSteps rubric", () => {
  it("shows descriptors under levels 0 to 4", async () => {
    renderPage(RubricRoute, "/rubric", seeded(["reviewer"]));
    expect(await screen.findByRole("columnheader", { name: "Level 0 · Not Yet Observed" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Level 4 · Extending" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: /Level 5/ })).not.toBeInTheDocument();
    expect(screen.getAllByText("Notices")).toHaveLength(2);
  });
});

describe("review queue", () => {
  it("lists items in review and lets reviewers decide", async () => {
    renderPage(ReviewRoute, "/review", seeded(["reviewer"]));
    expect(await screen.findByText("Waves week")).toBeInTheDocument();
    expect(screen.getByText("EXP-002")).toBeInTheDocument();
    expect(screen.getByLabelText("Change status for Waves week")).toBeInTheDocument();
    expect(screen.getByLabelText("Change status for EXP-002")).toBeInTheDocument();
  });

  it("does not give editors approval controls for items in review", async () => {
    renderPage(ReviewRoute, "/review", seeded(["editor"]));
    expect(await screen.findByText("Waves week")).toBeInTheDocument();
    expect(screen.queryByLabelText("Change status for EXP-002")).not.toBeInTheDocument();
  });
});

describe("administrator-only management", () => {
  it("lets only admins edit structure", async () => {
    renderPage(StructureRoute, "/structure", seeded(["editor"]));
    expect(await screen.findByLabelText("Domain 20 name")).toBeDisabled();
    expect(screen.getAllByLabelText(/Investigation \d+ name/)).toHaveLength(12);
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    cleanup();
    renderPage(StructureRoute, "/structure", seeded(["admin"]));
    expect(await screen.findByLabelText("Domain 20 name")).toBeEnabled();
  });

  it("puts KELO SkillRacer and LearnJamaica first and lets only admins edit", async () => {
    renderPage(IntegrationsRoute, "/integrations", seeded(["editor"]));
    const headings = await screen.findAllByRole("heading", { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual(["KELO Skill Racer", "LearnJamaica", "Base44"]);
    expect(screen.queryByLabelText("LearnJamaica status")).not.toBeInTheDocument();
    cleanup();
    renderPage(IntegrationsRoute, "/integrations", seeded(["admin"]));
    expect(await screen.findByLabelText("LearnJamaica status")).toBeInTheDocument();
  });

  it("refuses the team page to non-admins", async () => {
    renderPage(TeamRoute, "/team", seeded(["editor"]));
    expect(await screen.findByText("Only administrators can open this page.")).toBeInTheDocument();
  });

  it("lets admins grant roles but not change their own", async () => {
    const client = seeded(["admin"], (c) => c.setQueryData(teamQuery.queryKey, [
      { id: "u1", email: "me@example.org", display_name: "Me", avatar_url: null, created_at: "", updated_at: "", roles: ["admin"] },
      { id: "u2", email: "new@example.org", display_name: "New", avatar_url: null, created_at: "", updated_at: "", roles: [] },
    ]));
    renderPage(TeamRoute, "/team", client);
    expect(await screen.findByLabelText("Administrator for me@example.org")).toBeDisabled();
    expect(screen.getByLabelText("Editor for new@example.org")).toBeEnabled();
    expect(screen.getByText(/waiting for access/)).toBeInTheDocument();
  });
});

describe("bulk import and export", () => {
  it("hides import from reviewers but keeps export", async () => {
    renderPage(TransferRoute, "/transfer", seeded(["reviewer"]));
    expect(await screen.findByRole("button", { name: /Export CSV/ })).toBeEnabled();
    expect(screen.queryByLabelText("Import file")).not.toBeInTheDocument();
  });

  it("validates an uploaded file and imports only new rows in one insert", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({ insert });
    const user = userEvent.setup();
    renderPage(TransferRoute, "/transfer", seeded(["editor"]));
    const csv = [
      "level_code,week_number,content_type,language,title,fields_json",
      'explorers,1,weekly_plan,en,Dup,"{""overview"":""x""}"',
      'explorers,3,stem_activity,es,Flotar,"{""learning_goal"":""g"",""steps"":""s""}"',
      "explorers,40,lesson,en,Bad week,",
    ].join("\n");
    // jsdom's File.text() never settles, so give the test file a working one.
    const file = Object.assign(new File([csv], "plans.csv", { type: "text/csv" }), { text: () => Promise.resolve(csv) });
    await user.upload(await screen.findByLabelText("Import file"), file);
    expect(await screen.findByText(/1 ready, 1 duplicates skipped, 1 with errors/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Import 1 item" }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert.mock.calls[0]?.[0]).toHaveLength(1);
    expect(insert.mock.calls[0]?.[0][0]).toMatchObject({ title: "Flotar", content_type: "stem_activity", investigation_number: 1 });
  });
});
