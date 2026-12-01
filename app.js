import { isSupabaseConfigured, pageUrl, supabase } from "./supabase-client.js";

const form = document.querySelector("#auth-form");
const loginTab = document.querySelector("#login-tab");
const signupTab = document.querySelector("#signup-tab");
const nameField = document.querySelector("#name-field");
const fullNameInput = document.querySelector("#full-name");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const passwordHint = document.querySelector("#password-hint");
const passwordStrength = document.querySelector("#password-strength");
const passwordStrengthLabel = document.querySelector("#password-strength-label");
const passwordStrengthMeter = document.querySelector("#password-strength-meter");
const passwordStrengthSegments = [...document.querySelectorAll(".strength-segment")];
const authPanel = document.querySelector("#auth-panel");
const verificationPanel = document.querySelector("#verification-panel");
const formTitle = document.querySelector("#form-title");
const formDescription = document.querySelector("#form-description");
const submitButton = document.querySelector("#submit-button");
const submitLabel = document.querySelector("#submit-label");
const formMessage = document.querySelector("#form-message");
const verificationForm = document.querySelector("#verification-form");
const verificationCodeInput = document.querySelector("#verification-code");
const verificationCopy = document.querySelector("#verification-copy");
const verificationMessage = document.querySelector("#verification-message");
const verifyButton = document.querySelector("#verify-button");
const resendButton = document.querySelector("#resend-code");
const googleButton = document.querySelector("#google-button");
const discordButton = document.querySelector("#discord-button");

const pendingEmailKey = "ofm-va-pending-signup-email";
let mode = "login";
let pendingSignupEmail = sessionStorage.getItem(pendingEmailKey) ?? "";

function updatePasswordStrength() {
  const password = passwordInput.value;
  const checks = [
    /\p{Ll}/u.test(password) && /\p{Lu}/u.test(password),
    /\p{N}/u.test(password),
    /[^\p{L}\p{N}\s]/u.test(password),
  ];
  const lengthScore = password.length >= 12 ? 2 : password.length >= 4 ? 1 : 0;
  const score = Math.min(lengthScore + checks.filter(Boolean).length, password.length >= 8 ? 5 : 2);

  let label = "Saisissez un mot de passe";
  let level = "empty";
  if (password.length > 0 && password.length < 8) {
    label = "Trop court";
    level = "weak";
  } else if (password.length >= 8) {
    if (score >= 5) {
      label = "Fort";
      level = "strong";
    } else if (score === 4) {
      label = "Bon";
      level = "good";
    } else if (score === 3) {
      label = "Moyen";
      level = "medium";
    } else {
      label = "Faible";
      level = "weak";
    }
  }

  passwordStrength.dataset.strength = level;
  passwordStrengthLabel.textContent = label;
  passwordStrengthMeter.setAttribute("aria-valuenow", String(score));
  passwordStrengthMeter.setAttribute("aria-valuetext", label);
  passwordStrengthSegments.forEach((segment, index) => {
    segment.classList.toggle("is-filled", index < score);
  });
}

function clearMessage(element) {
  element.textContent = "";
  element.classList.remove("is-error");
  element.hidden = true;
}

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("is-error", isError);
  element.hidden = false;
}

function setMode(nextMode) {
  mode = nextMode;
  const isSignup = mode === "signup";
  nameField.hidden = !isSignup;
  fullNameInput.required = isSignup;
  passwordInput.autocomplete = isSignup ? "new-password" : "current-password";
  passwordHint.hidden = !isSignup;
  passwordStrength.hidden = !isSignup;
  if (isSignup) {
    passwordInput.setAttribute("aria-describedby", "password-hint password-strength-label password-strength-guidance");
  } else {
    passwordInput.removeAttribute("aria-describedby");
  }
  updatePasswordStrength();
  loginTab.classList.toggle("is-active", !isSignup);
  signupTab.classList.toggle("is-active", isSignup);
  loginTab.setAttribute("aria-pressed", String(!isSignup));
  signupTab.setAttribute("aria-pressed", String(isSignup));
  formTitle.textContent = isSignup ? "Créez votre compte" : "Connectez-vous à OFM VA";
  formDescription.textContent = isSignup
    ? "Un profil pour accéder aux offres et à la communauté."
    : "Retrouvez les offres et votre communauté.";
  submitLabel.textContent = isSignup ? "Créer mon compte" : "Se connecter";
  clearMessage(formMessage);
}

function showVerification(email) {
  pendingSignupEmail = email;
  sessionStorage.setItem(pendingEmailKey, email);
  authPanel.hidden = true;
  verificationPanel.hidden = false;
  verificationCopy.textContent = `Saisissez le code à 6 chiffres envoyé à ${email}.`;
  verificationCodeInput.value = "";
  clearMessage(verificationMessage);
  verificationCodeInput.focus();
}

function showAuthForm() {
  verificationPanel.hidden = true;
  authPanel.hidden = false;
  clearMessage(verificationMessage);
}

function redirectToDashboard() {
  window.location.replace(pageUrl("dashboard.html"));
}

async function submitAuth(event) {
  event.preventDefault();
  clearMessage(formMessage);

  if (!isSupabaseConfigured()) {
    showMessage(formMessage, "La connexion à Supabase n'est pas configurée.", true);
    return;
  }

  submitButton.disabled = true;
  submitLabel.textContent = "Veuillez patienter…";

  try {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (mode === "signup") {
      const displayName = fullNameInput.value.trim();
      if (!displayName) {
        showMessage(formMessage, "Saisissez un nom affiché pour créer votre profil.", true);
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: displayName } },
      });
      if (error) throw error;

      if (data.session) {
        redirectToDashboard();
        return;
      }

      passwordInput.value = "";
      showVerification(email);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    redirectToDashboard();
  } catch (error) {
    showMessage(formMessage, error instanceof Error ? error.message : "Connexion impossible. Réessayez.", true);
  } finally {
    submitButton.disabled = false;
    submitLabel.textContent = mode === "signup" ? "Créer mon compte" : "Se connecter";
  }
}

async function verifySignup(event) {
  event.preventDefault();
  clearMessage(verificationMessage);
  if (!pendingSignupEmail) {
    showAuthForm();
    showMessage(formMessage, "Aucune inscription en attente. Recommencez votre inscription.", true);
    return;
  }

  verifyButton.disabled = true;
  try {
    const { error } = await supabase.auth.verifyOtp({
      email: pendingSignupEmail,
      token: verificationCodeInput.value.trim(),
      type: "email",
    });
    if (error) throw error;
    sessionStorage.removeItem(pendingEmailKey);
    pendingSignupEmail = "";
    redirectToDashboard();
  } catch (error) {
    showMessage(verificationMessage, error instanceof Error ? error.message : "Code invalide. Vérifiez le code reçu et réessayez.", true);
  } finally {
    verifyButton.disabled = false;
  }
}

async function resendCode() {
  if (!pendingSignupEmail) {
    showMessage(verificationMessage, "Aucune inscription en attente. Recommencez votre inscription.", true);
    return;
  }

  resendButton.disabled = true;
  try {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: pendingSignupEmail,
    });
    if (error) throw error;
    showMessage(verificationMessage, `Un nouveau code a été envoyé à ${pendingSignupEmail}.`);
  } catch (error) {
    showMessage(verificationMessage, error instanceof Error ? error.message : "Impossible de renvoyer le code pour le moment.", true);
  } finally {
    resendButton.disabled = false;
  }
}

async function signInWithProvider(provider, button) {
  if (!isSupabaseConfigured()) {
    showMessage(formMessage, "La connexion à Supabase n'est pas configurée.", true);
    return;
  }

  button.disabled = true;
  clearMessage(formMessage);
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: pageUrl("dashboard.html") },
    });
    if (error) throw error;
  } catch (error) {
    showMessage(formMessage, error instanceof Error ? error.message : "Connexion avec ce fournisseur impossible.", true);
    button.disabled = false;
  }
}

loginTab.addEventListener("click", () => setMode("login"));
signupTab.addEventListener("click", () => setMode("signup"));
passwordInput.addEventListener("input", updatePasswordStrength);
form.addEventListener("submit", submitAuth);
verificationForm.addEventListener("submit", verifySignup);
resendButton.addEventListener("click", resendCode);
googleButton.addEventListener("click", () => signInWithProvider("google", googleButton));
discordButton.addEventListener("click", () => signInWithProvider("discord", discordButton));

document.querySelector("#change-email").addEventListener("click", () => {
  pendingSignupEmail = "";
  sessionStorage.removeItem(pendingEmailKey);
  showAuthForm();
  setMode("signup");
  emailInput.value = "";
  emailInput.focus();
});

document.querySelector("#password-toggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const shouldShow = passwordInput.type === "password";
  passwordInput.type = shouldShow ? "text" : "password";
  button.textContent = shouldShow ? "Masquer" : "Afficher";
  button.setAttribute("aria-label", shouldShow ? "Masquer le mot de passe" : "Afficher le mot de passe");
  button.setAttribute("aria-pressed", String(shouldShow));
});

setMode("login");
if (pendingSignupEmail) showVerification(pendingSignupEmail);

if (isSupabaseConfigured()) {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) {
    showMessage(formMessage, "Impossible de vérifier votre session. Rechargez la page pour réessayer.", true);
  } else if (session?.user) {
    redirectToDashboard();
  }
}
