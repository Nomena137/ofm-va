import { isSupabaseConfigured, pageUrl, supabase } from "./supabase-client.js";
import { loadSiteLogo } from "./site-brand.js";

const form = document.querySelector("#auth-form");
const loginTab = document.querySelector("#login-tab");
const signupTab = document.querySelector("#signup-tab");
const nameField = document.querySelector("#name-field");
const fullNameInput = document.querySelector("#full-name");
const usernameField = document.querySelector("#username-field");
const usernameInput = document.querySelector("#username");
const identifierField = document.querySelector("#identifier-field");
const identifierInput = document.querySelector("#identifier");
const emailField = document.querySelector("#email-field");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const passwordHint = document.querySelector("#password-hint");
const passwordStrength = document.querySelector("#password-strength");
const passwordStrengthLabel = document.querySelector("#password-strength-label");
const passwordStrengthMeter = document.querySelector("#password-strength-meter");
const passwordStrengthSegments = [...document.querySelectorAll(".strength-segment")];
const authPanel = document.querySelector("#auth-panel");
const confirmationPanel = document.querySelector("#confirmation-panel");
const verificationForm = document.querySelector("#verification-form");
const verificationInputs = [...document.querySelectorAll("[data-otp-digit]")];
const verifyCodeButton = document.querySelector("#verify-code");
const verifyCodeLabel = document.querySelector("#verify-code-label");
const formTitle = document.querySelector("#form-title");
const formDescription = document.querySelector("#form-description");
const submitButton = document.querySelector("#submit-button");
const submitLabel = document.querySelector("#submit-label");
const formMessage = document.querySelector("#form-message");
const confirmationCopy = document.querySelector("#confirmation-copy");
const confirmationMessage = document.querySelector("#confirmation-message");
const resendCodeButton = document.querySelector("#resend-code");
const googleButton = document.querySelector("#google-button");
const discordButton = document.querySelector("#discord-button");

const pendingEmailKey = "ofm-va-pending-signup-email";
let mode = "login";
let pendingConfirmationEmail = sessionStorage.getItem(pendingEmailKey) ?? "";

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

function clearVerificationCode() {
  verificationInputs.forEach((input) => {
    input.value = "";
  });
}

function distributeVerificationCode(value, startIndex = 0) {
  const digits = value.replace(/\D/g, "").slice(0, verificationInputs.length);
  const firstIndex = digits.length === verificationInputs.length ? 0 : startIndex;
  for (let index = firstIndex; index < verificationInputs.length; index += 1) {
    verificationInputs[index].value = digits[index - firstIndex] ?? "";
  }
  if (digits.length > 0) {
    verificationInputs[Math.min(firstIndex + digits.length - 1, verificationInputs.length - 1)].focus();
  }
}

function setMode(nextMode) {
  mode = nextMode;
  const isSignup = mode === "signup";
  nameField.hidden = !isSignup;
  fullNameInput.required = isSignup;
  usernameField.hidden = !isSignup;
  usernameInput.required = isSignup;
  identifierField.hidden = isSignup;
  identifierInput.required = !isSignup;
  emailField.hidden = !isSignup;
  emailInput.required = isSignup;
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

function showConfirmation(email) {
  pendingConfirmationEmail = email;
  sessionStorage.setItem(pendingEmailKey, email);
  authPanel.hidden = true;
  confirmationPanel.hidden = false;
  confirmationCopy.textContent = `Nous avons envoyé un code à 6 chiffres à ${email}. Saisissez-le pour activer votre compte.`;
  clearMessage(confirmationMessage);
  verificationInputs[0].focus();
}

function showAuthForm() {
  confirmationPanel.hidden = true;
  authPanel.hidden = false;
  clearVerificationCode();
  clearMessage(confirmationMessage);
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
    const password = passwordInput.value;

    if (mode === "signup") {
      const email = emailInput.value.trim();
      const displayName = fullNameInput.value.trim();
      const username = usernameInput.value.trim().toLowerCase();
      if (!displayName) {
        showMessage(formMessage, "Saisissez un nom affiché pour créer votre profil.", true);
        return;
      }
      if (!/^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/.test(username)) {
        showMessage(formMessage, "Le nom d’utilisateur doit contenir 3 à 24 lettres minuscules, chiffres, points ou tirets bas; il doit commencer et finir par une lettre ou un chiffre.", true);
        return;
      }
      usernameInput.value = username;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: displayName, username } },
      });
      if (error) {
        if (error.code === "23505" || /profiles_username_unique_idx/i.test(error.message)) {
          throw new Error("Ce nom d’utilisateur est déjà utilisé. Choisissez-en un autre.");
        }
        throw error;
      }

      if (data.session) {
        sessionStorage.removeItem(pendingEmailKey);
        redirectToDashboard();
        return;
      }

      passwordInput.value = "";
      showConfirmation(email);
      return;
    }

    const identifier = identifierInput.value.trim();
    if (identifier.includes("@")) {
      const { error } = await supabase.auth.signInWithPassword({ email: identifier, password });
      if (error) throw error;
    } else {
      const { data, error } = await supabase.functions.invoke("username-login", {
        body: { username: identifier.toLowerCase(), password },
      });
      if (error) {
        const status = error.context instanceof Response ? error.context.status : 0;
        if (status === 404) {
          throw new Error("La connexion par nom d’utilisateur n’est pas encore activée. Déployez la fonction Supabase username-login.");
        }
        throw new Error("Nom d’utilisateur ou mot de passe incorrect.");
      }
      if (!data?.access_token || !data?.refresh_token) {
        throw new Error("La connexion par nom d’utilisateur a renvoyé une réponse invalide.");
      }
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });
      if (sessionError) throw sessionError;
    }
    redirectToDashboard();
  } catch (error) {
    showMessage(formMessage, error instanceof Error ? error.message : "Connexion impossible. Réessayez.", true);
  } finally {
    submitButton.disabled = false;
    submitLabel.textContent = mode === "signup" ? "Créer mon compte" : "Se connecter";
  }
}

async function verifySignupCode(event) {
  event.preventDefault();
  clearMessage(confirmationMessage);

  const token = verificationInputs.map((input) => input.value).join("");
  if (!/^\d{6}$/.test(token)) {
    showMessage(confirmationMessage, "Saisissez les six chiffres reçus par e-mail.", true);
    return;
  }
  if (!isSupabaseConfigured()) {
    showMessage(confirmationMessage, "La connexion à Supabase n'est pas configurée.", true);
    return;
  }

  verifyCodeButton.disabled = true;
  verifyCodeLabel.textContent = "Vérification…";
  try {
    const { error } = await supabase.auth.verifyOtp({
      email: pendingConfirmationEmail,
      token,
      type: "email",
    });
    if (error) throw error;

    sessionStorage.removeItem(pendingEmailKey);
    pendingConfirmationEmail = "";
    redirectToDashboard();
  } catch (error) {
    const detail = error instanceof Error ? error.message : "";
    const message = /token has expired or is invalid/i.test(detail)
      ? "Ce code est invalide ou expiré. Utilisez le code du dernier e-mail reçu ou renvoyez-en un nouveau."
      : detail || "Le code n'a pas pu être vérifié. Réessayez.";
    showMessage(confirmationMessage, message, true);
  } finally {
    verifyCodeButton.disabled = false;
    verifyCodeLabel.textContent = "Confirmer le code";
  }
}

async function resendConfirmationCode() {
  if (!pendingConfirmationEmail) {
    showMessage(confirmationMessage, "Aucune inscription en attente. Recommencez votre inscription.", true);
    return;
  }

  if (!isSupabaseConfigured()) {
    showMessage(confirmationMessage, "La connexion à Supabase n'est pas configurée.", true);
    return;
  }

  resendCodeButton.disabled = true;
  try {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: pendingConfirmationEmail,
    });
    if (error) throw error;
    clearVerificationCode();
    verificationInputs[0].focus();
    showMessage(confirmationMessage, `Un nouveau code a été envoyé à ${pendingConfirmationEmail}.`);
  } catch (error) {
    showMessage(confirmationMessage, error instanceof Error ? error.message : "Impossible de renvoyer le code pour le moment.", true);
  } finally {
    resendCodeButton.disabled = false;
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
verificationForm.addEventListener("submit", verifySignupCode);
resendCodeButton.addEventListener("click", resendConfirmationCode);
verificationInputs.forEach((input, index) => {
  input.addEventListener("input", (event) => {
    const digits = event.currentTarget.value.replace(/\D/g, "");
    if (digits.length > 1) {
      distributeVerificationCode(digits, index);
      return;
    }
    event.currentTarget.value = digits;
    if (digits && index < verificationInputs.length - 1) {
      verificationInputs[index + 1].focus();
    }
  });
  input.addEventListener("paste", (event) => {
    const pasted = event.clipboardData?.getData("text") ?? "";
    if (!/\d/.test(pasted)) return;
    event.preventDefault();
    distributeVerificationCode(pasted, index);
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Backspace" && !input.value && index > 0) {
      verificationInputs[index - 1].focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      verificationInputs[index - 1].focus();
    } else if (event.key === "ArrowRight" && index < verificationInputs.length - 1) {
      verificationInputs[index + 1].focus();
    }
  });
});
googleButton.addEventListener("click", () => signInWithProvider("google", googleButton));
discordButton.addEventListener("click", () => signInWithProvider("discord", discordButton));

document.querySelector("#change-email").addEventListener("click", () => {
  pendingConfirmationEmail = "";
  sessionStorage.removeItem(pendingEmailKey);
  showAuthForm();
  setMode("signup");
  emailInput.value = "";
  usernameInput.value = "";
  emailInput.focus();
});

usernameInput.addEventListener("blur", () => {
  usernameInput.value = usernameInput.value.trim().toLowerCase();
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
if (pendingConfirmationEmail) showConfirmation(pendingConfirmationEmail);

if (isSupabaseConfigured()) {
  loadSiteLogo(supabase).then(
    (logoError) => {
      if (logoError) console.error("Impossible de charger le logo du site :", logoError);
    },
    (error) => console.error("Impossible de charger le logo du site :", error),
  );
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) {
    showMessage(formMessage, "Impossible de vérifier votre session. Rechargez la page pour réessayer.", true);
  } else if (session?.user) {
    sessionStorage.removeItem(pendingEmailKey);
    redirectToDashboard();
  }
}
