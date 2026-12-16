import { describe, expect, it } from "vitest";
import { AuthorizationError } from "../authz/permissions";

describe("administration AuthorizationError helpers", () => {
  it("supports not-found status codes used by admin APIs", () => {
    const err = new AuthorizationError("NOT_FOUND", "Doctor not found.", 404);
    expect(err.status).toBe(404);
    expect(err.code).toBe("NOT_FOUND");
  });

  it("blocks self-removal of SUPER_ADMIN with 400 semantics", () => {
    const err = new AuthorizationError(
      "CANNOT_REMOVE_OWN_ADMIN",
      "You cannot remove your own SUPER_ADMIN role.",
      400,
    );
    expect(err.status).toBe(400);
  });
});
