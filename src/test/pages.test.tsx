import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { supabaseMocks as mocks } from "./supabase-mock";
import { competency, investigations, levels } from "./fixtures";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { signOut: mocks.signOut, getUser: mocks.getUser },
    from: mocks.from,
  },
}));
vi.mock("sonner", () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
  Toaster: () => null,
}));

import { competenciesQuery } from "@/lib/competencies";
import { contentQuery, myAccessQuery, structureQuery, type AppRole } from "@/lib/curriculum";
import { Route as CompetenciesRoute } from "@/routes/_authenticated/competencies";
import { Route as DashboardRoute } from "@/routes/_authenticated/dashboard";

type Access = { userId: string; email: string; roles: AppRole[]; profile: null; schools: []; licenceEnded: boolean };

function access(roles: AppRole[]): Access {
  return { userId: "u1", email: "teacher@example.org", roles, profile: null, schools: [], licenceEnded: false };
}

function seededClient(roles: AppRole[]) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(myAccessQuery.queryKey, access(roles));
  client.setQueryData(structureQuery.queryKey, { levels, investigations, domains: [{ number: 1, name: "Language", description: null }] });
  client.setQueryData(contentQuery.queryKey, []);
  client.setQueryData(competenciesQuery.queryKey, [
    competency({ id: "c-1", identifier: "EXP-001", observable_objective: "Child can describe sea waves", vocabulary_primary: "wave" }),
    competency({ id: "c-2", identifier: "EXP-002", observable_objective: "Child can sort shells", vocabulary_primary: "shell", status: "in_review" }),
  ]);
  return client;
}

function renderRoute(route: typeof DashboardRoute | typeof CompetenciesRoute, path: string, client: QueryClient) {
  const Component = route.options.component;
  if (!Component) throw new Error("route has no component");
  const root = createRootRoute({ component: Outlet });
  const page = createRoute({ getParentRoute: () => root, path, component: Component });
  const dashboard = path === "/dashboard" ? page : createRoute({ getParentRoute: () => root, path: "/dashboard", component: () => <p>dashboard page</p> });
  const competencies = path === "/competencies" ? page : createRoute({ getParentRoute: () => root, path: "/competencies", component: () => <p>competencies page</p> });
  const auth = createRoute({ getParentRoute: () => root, path: "/auth", component: () => <p>sign in page</p> });
  const router = createRouter({
    routeTree: root.addChildren([dashboard, competencies, auth]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => cleanup());

describe("dashboard", () => {
  it("tells users without a role to wait for an administrator, and hides navigation", async () => {
    renderRoute(DashboardRoute, "/dashboard", seededClient([]));
    expect(await screen.findByText(/waiting for an administrator/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Competency management" })).not.toBeInTheDocument();
  });

  it("links staff to competency management (previously unreachable from the UI)", async () => {
    renderRoute(DashboardRoute, "/dashboard", seededClient(["editor"]));
    const link = await screen.findByRole("link", { name: "Competency management" });
    expect(link).toHaveAttribute("href", "/competencies");
  });

  it("navigates to the competencies page when the link is clicked", async () => {
    const user = userEvent.setup();
    renderRoute(DashboardRoute, "/dashboard", seededClient(["admin"]));
    await user.click(await screen.findByRole("link", { name: "Competency management" }));
    expect(await screen.findByText("competencies page")).toBeInTheDocument();
  });

  it("shows production progress for each of the three levels", async () => {
    renderRoute(DashboardRoute, "/dashboard", seededClient(["admin"]));
    expect(await screen.findByText(/Little Explorers \(3–4\) — 0\/36 weeks approved/)).toBeInTheDocument();
    expect(screen.getByText(/Little Discoverers/)).toBeInTheDocument();
    expect(screen.getByText(/Little Innovators/)).toBeInTheDocument();
  });

  it("signs out and returns to the sign-in page", async () => {
    mocks.signOut.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    renderRoute(DashboardRoute, "/dashboard", seededClient(["admin"]));
    await user.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("sign in page")).toBeInTheDocument();
  });
});

describe("competency management page", () => {
  it("shows editors the Add and Import actions", async () => {
    renderRoute(CompetenciesRoute, "/competencies", seededClient(["editor"]));
    expect(await screen.findByRole("button", { name: /Add competency/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Import/ })).toBeInTheDocument();
  });

  it("hides Add and Import from reviewers, who can still view and export", async () => {
    renderRoute(CompetenciesRoute, "/competencies", seededClient(["reviewer"]));
    expect(await screen.findByText("EXP-001")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add competency/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Import/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "View" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: /Export CSV/ })).toBeEnabled();
  });

  it("shows the waiting message to users with no role", async () => {
    renderRoute(CompetenciesRoute, "/competencies", seededClient([]));
    expect(await screen.findByText(/waiting for an administrator/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to dashboard" })).toHaveAttribute("href", "/dashboard");
  });

  it("reports progress against each level's expected total", async () => {
    renderRoute(CompetenciesRoute, "/competencies", seededClient(["admin"]));
    // Explorers hold both seeded records (capacity 2); Discoverers and Innovators are empty (capacity 5 each).
    expect(await screen.findByText("2/2")).toBeInTheDocument();
    expect(screen.getAllByText("0/5")).toHaveLength(2);
    expect(screen.getByText(/Ages 3–4 · 0 remaining/)).toBeInTheDocument();
    expect(screen.getAllByText(/Ages \d–\d · 5 remaining/)).toHaveLength(2);
  });

  it("filters by search text and shows an empty state when nothing matches", async () => {
    const user = userEvent.setup();
    renderRoute(CompetenciesRoute, "/competencies", seededClient(["admin"]));
    expect(await screen.findByText("2 matching competencies")).toBeInTheDocument();

    const search = screen.getByLabelText("Search competencies");
    await user.type(search, "shell");
    expect(screen.getByText("1 matching competencies")).toBeInTheDocument();
    expect(screen.getByText("EXP-002")).toBeInTheDocument();
    expect(screen.queryByText("EXP-001")).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "zzz-no-match");
    expect(screen.getByText("No competencies found")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export CSV/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Export JSON/ })).toBeDisabled();
  });

  it("offers status changes only where the role may make them", async () => {
    renderRoute(CompetenciesRoute, "/competencies", seededClient(["editor"]));
    await screen.findByText("EXP-001");
    // Editor may send a draft for review, but not move an in-review item.
    expect(screen.getByLabelText("Change status for EXP-001")).toBeInTheDocument();
    expect(screen.queryByLabelText("Change status for EXP-002")).not.toBeInTheDocument();
  });

  it("opens workflow history for a competency", async () => {
    mocks.from.mockImplementation(() => ({
      select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: [{ id: "h1", from_status: "draft", to_status: "in_review", note: "Ready for check", created_at: "2026-01-02T00:00:00Z" }], error: null }) }) }),
    }));
    const user = userEvent.setup();
    renderRoute(CompetenciesRoute, "/competencies", seededClient(["admin"]));
    await user.click(await screen.findByRole("button", { name: "History for EXP-001" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Workflow history")).toBeInTheDocument();
    expect(await within(dialog).findByText("Ready for check")).toBeInTheDocument();
    expect(within(dialog).getByText(/Draft → In review/)).toBeInTheDocument();
  });
});
