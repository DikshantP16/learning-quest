import { describe, expect, it } from "vitest";
import { getSignInErrorMessage, getSignUpErrorMessage } from "./auth-error-messages";

describe("auth error messages", () => {
  it("explains an unconfirmed email without revealing account details", () => {
    expect(getSignInErrorMessage("email_not_confirmed")).toContain("confirm your email");
    expect(getSignInErrorMessage("invalid_credentials")).toContain("password is incorrect");
  });

  it("guides duplicate-email signups to existing account recovery", () => {
    const message = getSignUpErrorMessage({ code: "email_exists" });
    expect(message).toContain("may already be registered");
    expect(message).toContain("resetting your password");
  });

  it("translates common signup failures into clear next steps", () => {
    expect(getSignUpErrorMessage({ code: "signup_disabled" })).toContain("contact support");
    expect(getSignUpErrorMessage({ code: "over_email_send_rate_limit" })).toContain("Wait a few minutes");
    expect(getSignUpErrorMessage({ message: "That username is already taken" })).toContain("Choose another username");
  });
});
