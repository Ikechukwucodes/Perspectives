import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { apiBase } from "./api";

type AuthPageProps = { mode: "login" | "register" };
type AuthResponse = {
  user?: { role?: string };
  message?: string;
  error?: string;
};

function currentTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function AuthPage({ mode }: AuthPageProps) {
  const registering = mode === "register";
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(form.get("password") ?? "");
    const body = registering
      ? {
          firstName: String(form.get("firstName") ?? "").trim(),
          lastName: String(form.get("lastName") ?? "").trim(),
          email,
          password,
          confirmPassword: String(form.get("confirmPassword") ?? ""),
          dateOfBirth: String(form.get("dateOfBirth") ?? ""),
          country: String(form.get("country") ?? "")
            .trim()
            .toUpperCase(),
          timezone: String(form.get("timezone") ?? "").trim(),
          termsConsent: form.get("termsConsent") === "on",
          privacyConsent: form.get("privacyConsent") === "on",
          faithPreference: String(form.get("faithPreference") ?? "optional"),
        }
      : { email, password };

    try {
      const response = await fetch(
        `${apiBase}/api/auth/${registering ? "register/patient" : "login"}`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      let result: AuthResponse = {};
      try {
        result = (await response.json()) as AuthResponse;
      } catch {
        // Keep the response handling generic if the server did not send JSON.
      }
      if (registering && response.status === 409) {
        const loginResponse = await fetch(`${apiBase}/api/auth/login`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const loginResult = (await loginResponse
          .json()
          .catch(() => ({}))) as AuthResponse;
        if (loginResponse.ok && loginResult.user?.role) {
          result = loginResult;
        } else {
          throw new Error(
            "This email is already registered. Sign in with that account’s password, or use password reset if you can’t remember it.",
          );
        }
      } else if (!response.ok) {
        throw new Error(
          result.message ??
            result.error ??
            (response.status === 409
              ? "An account with this email may already exist. Try signing in."
              : "We couldn’t complete that request. Check your details and try again."),
        );
      }

      const destination =
        result.user?.role === "admin"
          ? "/admin/dashboard"
          : result.user?.role === "psychologist"
            ? "/psychologist/application"
            : "/patient/dashboard";
      navigate(destination, { replace: true });
    } catch (caught) {
      setError(
        caught instanceof TypeError
          ? "Couldn’t connect to PERSPECTIVES. Make sure the API server is running, then try again."
          : caught instanceof Error
            ? caught.message
            : "Something went wrong. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="form-card auth-card" aria-labelledby="auth-form-title">
      <div className="auth-intro">
        <ShieldCheck aria-hidden="true" size={22} />
        <span>Your information is handled with care.</span>
      </div>
      <h2 id="auth-form-title">
        {registering ? "Create a patient account" : "Sign in securely"}
      </h2>
      <p>
        {registering
          ? "Start with the basics. You can choose what support looks like later."
          : "Welcome back. Sign in to continue to your PERSPECTIVES account."}
      </p>
      <form onSubmit={submit}>
        <div className="form-grid">
          {registering && (
            <>
              <label>
                First name
                <input
                  name="firstName"
                  autoComplete="given-name"
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Last name
                <input
                  name="lastName"
                  autoComplete="family-name"
                  required
                  maxLength={80}
                />
              </label>
            </>
          )}
          <label className={registering ? "auth-wide" : ""}>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label className={registering ? "auth-wide" : ""}>
            Password
            <input
              name="password"
              type="password"
              autoComplete={registering ? "new-password" : "current-password"}
              required
              minLength={registering ? 12 : 1}
              maxLength={128}
              aria-describedby={registering ? "password-hint" : undefined}
            />
            {registering && (
              <small id="password-hint">Use at least 12 characters.</small>
            )}
          </label>
          {registering && (
            <>
              <label className="auth-wide">
                Confirm password
                <input
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                />
              </label>
              <label>
                Date of birth
                <input
                  name="dateOfBirth"
                  type="date"
                  required
                  autoComplete="bday"
                />
              </label>
              <label>
                Country code
                <input
                  name="country"
                  required
                  minLength={2}
                  maxLength={2}
                  placeholder="US"
                  autoComplete="country"
                />
              </label>
              <label className="auth-wide">
                Timezone
                <input
                  name="timezone"
                  required
                  maxLength={80}
                  defaultValue={currentTimezone()}
                />
              </label>
              <label className="auth-wide">
                Faith preference{" "}
                <span className="auth-optional">(optional)</span>
                <select name="faithPreference" defaultValue="optional">
                  <option value="optional">
                    I’m open to discussing this later
                  </option>
                  <option value="welcome">
                    Faith may be part of my support
                  </option>
                  <option value="prefer-not">
                    I prefer not to include faith
                  </option>
                </select>
              </label>
              <label className="check-row auth-wide">
                <input name="termsConsent" type="checkbox" required />I agree to
                the Terms of Use.
              </label>
              <label className="check-row auth-wide">
                <input name="privacyConsent" type="checkbox" required />I have
                read the Privacy Notice.
              </label>
            </>
          )}
        </div>
        {error && (
          <p className="form-status auth-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="primary-button auth-submit"
          type="submit"
          disabled={pending}
        >
          {pending
            ? "Please wait…"
            : registering
              ? "Create patient account"
              : "Sign in"}
          {!pending && <ArrowRight aria-hidden="true" size={17} />}
        </button>
      </form>
      {registering && (
        <p className="auth-disclaimer">
          Email verification delivery is not configured in this development
          environment. Please do not use a real password.
        </p>
      )}
      <p className="auth-switch">
        {registering ? "Already have an account? " : "New to PERSPECTIVES? "}
        <Link to={registering ? "/login" : "/register"}>
          {registering ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </section>
  );
}
