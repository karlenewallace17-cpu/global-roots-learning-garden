import { QueryClient } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeQuery, supabaseMocks as mocks } from "./supabase-mock";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: mocks.getUser,
      signInWithPassword: mocks.signInWithPassword,
      signUp: mocks.signUp,
      signOut: mocks.signOut,
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    from: mocks.from,
  },
}));
vi.mock("sonner", () => ({
  toast: { error: mocks.toastError, success: mocks.toastSuccess },
  Toaster: () => null,
}));

import { routeTree } from "@/routeTree.gen";
import { Route as AuthRoute } from "@/routes/auth";

function renderAuthPage() {
  const AuthPage = AuthRoute.options.component;
  if (!AuthPage) throw new Error("auth route has no component");
  const root = createRootRoute({ component: Outlet });
  const auth = createRoute({ getParentRoute: () => root, path: "/auth", component: AuthPage });
  const home = createRoute({ getParentRoute: () => root, path: "/", component: () => <p>home</p> });
  const dashboard = createRoute({ getParentRoute: () => root, path: "/dashboard", component: () => <p>dashboard reached</p> });
  const router = createRouter({
    routeTree: root.addChildren([auth, home, dashboard]),
    history: createMemoryHistory({ initialEntries: ["/auth"] }),
  });
  render(<RouterProvider router={router} />);
  return router;
}

function realRouter(path: string) {
  return createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(() => cleanup());

describe("auth page", () => {
  it("signs in with the entered credentials and goes to the dashboard", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    renderAuthPage();

    await user.type(await screen.findByLabelText("Email"), "teacher@example.org");
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(mocks.signInWithPassword).toHaveBeenCalledWith({ email: "teacher@example.org", password: "correct-horse" }),
    );
    expect(await screen.findByText("dashboard reached")).toBeInTheDocument();
  });

  it("shows the error and stays on the page when sign-in fails", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: new Error("Invalid login credentials") });
    const user = userEvent.setup();
    renderAuthPage();

    await user.type(await screen.findByLabelText("Email"), "x@example.org");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Invalid login credentials"));
    expect(screen.queryByText("dashboard reached")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("requires a password of at least 8 characters", async () => {
    renderAuthPage();
    expect(await screen.findByLabelText("Password")).toHaveAttribute("minlength", "8");
  });

  it("creates an account, passes the display name, and asks the user to confirm by email", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    const user = userEvent.setup();
    renderAuthPage();

    await user.click(await screen.findByRole("button", { name: /Create an account/ }));
    await user.type(screen.getByLabelText("Display name"), "Ms Brown");
    await user.type(screen.getByLabelText("Email"), "new@example.org");
    await user.type(screen.getByLabelText("Password"), "long-enough-pw");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(mocks.signUp).toHaveBeenCalledTimes(1));
    const arg = mocks.signUp.mock.calls[0]?.[0];
    expect(arg.email).toBe("new@example.org");
    expect(arg.options.data).toEqual({ display_name: "Ms Brown" });
    expect(arg.options.emailRedirectTo).toMatch(/\/dashboard$/);
    expect(await screen.findByText("Check your email")).toBeInTheDocument();
  });

  it("can switch between sign-in and sign-up", async () => {
    const user = userEvent.setup();
    renderAuthPage();
    await user.click(await screen.findByRole("button", { name: /Create an account/ }));
    expect(screen.getByRole("heading", { name: "Create a team account" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Already have an account/ }));
    expect(screen.getByRole("heading", { name: "Team sign in" })).toBeInTheDocument();
  });
});

describe("authentication guard (real route tree)", () => {
  it.each(["/dashboard", "/competencies"])("redirects signed-out visitors from %s to /auth", async (path) => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const router = realRouter(path);
    await router.load();
    expect(router.state.location.pathname).toBe("/auth");
  });

  it("lets signed-in users through to /dashboard", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u1", email: "a@example.org" } } });
    mocks.from.mockImplementation((table: string) =>
      table === "user_roles" ? fakeQuery({ data: [{ role: "admin" }], error: null }) : fakeQuery({ data: null, error: null }),
    );
    const router = realRouter("/dashboard");
    await router.load();
    expect(router.state.location.pathname).toBe("/dashboard");
  });

  it("serves the public homepage and sign-in page without authentication", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    for (const path of ["/", "/auth"]) {
      const router = realRouter(path);
      await router.load();
      expect(router.state.location.pathname).toBe(path);
    }
    expect(mocks.getUser).not.toHaveBeenCalled();
  });
});
