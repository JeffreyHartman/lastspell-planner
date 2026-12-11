// @vitest-environment happy-dom
// @vitest-environment-options { "url": "http://localhost/" }

// Tests for opening a saved build in `App.vue`: the stored name must survive,
// and a legacy stored query is rewritten to the compact format.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp, nextTick, type App as VueApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";

vi.mock("@vercel/analytics", () => ({ inject: () => {} }));

const STORAGE_KEY = "tls-planner.saved-builds.v1";

type StoredBuild = { id: string; name: string; query: string; createdAt: string; updatedAt: string };

let app: VueApp | null = null;
let root: HTMLElement;

const settle = async () => {
  for (let i = 0; i < 5; i++) await nextTick();
};

const storedBuilds = (): StoredBuild[] => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");

const mountWithSavedBuilds = async (builds: StoredBuild[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(builds));
  app = createApp(App).use(createPinia());
  app.mount(root);
  await settle();
};

const openSavedBuild = async (name: string) => {
  const button = [...root.querySelectorAll<HTMLButtonElement>("aside button")].find(
    (b) => b.textContent?.trim() === name,
  );
  if (!button) throw new Error(`no saved build button named ${name}`);
  button.click();
  await settle();
};

const nameInput = () => root.querySelector<HTMLInputElement>("input[placeholder='Untitled Build']")!;

const memoryStorage = (): Storage => {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
};

beforeEach(() => {
  // Node 26 defines its own global localStorage, which hides happy-dom's.
  vi.stubGlobal("localStorage", memoryStorage());
  window.history.replaceState({}, "", "/");
  root = document.createElement("div");
  document.body.append(root);
});

afterEach(() => {
  app?.unmount();
  app = null;
  root.remove();
  vi.unstubAllGlobals();
});

describe("opening a saved build", () => {
  it("keeps the name of a legacy saved build and rewrites its query", async () => {
    await mountWithSavedBuilds([
      {
        id: "feb",
        name: "February build",
        query: "c0p=1-1&wpns=sword~3",
        createdAt: "2026-02-20T00:00:00.000Z",
        updatedAt: "2026-02-20T00:00:00.000Z",
      },
    ]);

    await openSavedBuild("February build");

    const [saved] = storedBuilds();
    expect(saved.name).toBe("February build");
    expect(nameInput().value).toBe("February build");
    // b = "0..1.1|1.3|": Fatality in column 0, Sword at 3 stars.
    expect(saved.query).toBe("name=February+build&b=MC4uMS4xfDEuM3w");
    expect(window.location.search.slice(1)).toBe(saved.query);
  });

  it("does not rewrite a compact saved build on open, even when decoding drops data", async () => {
    // b = "0..1.1,38.3|1.3|": Sadist (38) is tier 4 now, so decoding drops it.
    const query = "name=March+build&b=MC4uMS4xLDM4LjN8MS4zfA";
    await mountWithSavedBuilds([
      {
        id: "mar",
        name: "March build",
        query,
        createdAt: "2026-03-05T00:00:00.000Z",
        updatedAt: "2026-03-05T00:00:00.000Z",
      },
    ]);

    await openSavedBuild("March build");

    const [saved] = storedBuilds();
    expect(saved.query).toBe(query);
    expect(saved.updatedAt).toBe("2026-03-05T00:00:00.000Z");
    expect(window.location.search).toBe("?name=March+build&b=MC4uMS4xfDEuM3w");
  });
});
