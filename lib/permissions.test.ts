import { describe, expect, it } from "vitest";

import { roleCan } from "@/lib/permissions";

describe("role → permission matrix", () => {
  it("admin can do everything, including org management", () => {
    expect(roleCan("org:admin", "org:manage")).toBe(true);
    expect(roleCan("org:admin", "billing:view")).toBe(true);
    expect(roleCan("org:admin", "template:manage")).toBe(true);
    expect(roleCan("org:admin", "chat:create")).toBe(true);
  });

  it("manager gets billing/template oversight but not member management", () => {
    expect(roleCan("org:manager", "billing:view")).toBe(true);
    expect(roleCan("org:manager", "template:manage")).toBe(true);
    expect(roleCan("org:manager", "project:edit")).toBe(true);
    expect(roleCan("org:manager", "org:manage")).toBe(false);
  });

  it("member can work but not administer", () => {
    expect(roleCan("org:member", "project:create")).toBe(true);
    expect(roleCan("org:member", "chat:create")).toBe(true);
    expect(roleCan("org:member", "document:edit")).toBe(true);
    expect(roleCan("org:member", "export:create")).toBe(true);
    expect(roleCan("org:member", "billing:view")).toBe(false);
    expect(roleCan("org:member", "template:manage")).toBe(false);
    expect(roleCan("org:member", "org:manage")).toBe(false);
  });

  it("viewer is read-only", () => {
    expect(roleCan("org:viewer", "project:read")).toBe(true);
    expect(roleCan("org:viewer", "project:edit")).toBe(false);
    expect(roleCan("org:viewer", "chat:create")).toBe(false);
  });

  it("unknown or missing roles degrade to no permissions", () => {
    expect(roleCan("org:intruder", "project:read")).toBe(false);
    expect(roleCan(null, "project:read")).toBe(false);
    expect(roleCan(undefined, "project:read")).toBe(false);
  });
});
