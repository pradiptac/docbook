import { AuthorizationError } from "@docbook/business-logic";

/** Refuses an admin who is signed in as somebody else. */
export function assertInPerson(impersonated: boolean): void {
  if (!impersonated) return;
  throw new AuthorizationError("FORBIDDEN", "Only this person can do this, not an admin signed in as them.", 403);
}
