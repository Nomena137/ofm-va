import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config.js";

const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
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
const submitButton = document.querySelector("#submit-button");
const submitLabel = document.querySelector("#submit-label");
const formMessage = document.querySelector("#form-message");
const authCard = document.querySelector(".auth-card");
const accountCard = document.querySelector("#account-card");
const formTitle = document.querySelector("#form-title");
const formDescription = document.querySelector("#form-description");

let mode = "login";

document.querySelector("#year").textContent = String(new Date().getFullYear());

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
  loginTab.setAttribute("aria-selected", String(!isSignup));
  signupTab.setAttribute("aria-selected", String(isSignup));
  formTitle.textContent = isSignup ? "Créez votre compte" : "Ravi de vous revoir";
  formDescription.textContent = isSignup
    ? "Quelques informations et votre espace sera prêt."
    : "Connectez-vous pour accéder à votre espace.";
  submitLabel.textContent = isSignup ? "Créer mon compte" : "Se connecter";
  clearMessage();
}

function showMessage(message, isError = false) {
  formMessage.textContent = message;
  formMessage.classList.toggle("is-error", isError);
  formMessage.hidden = false;
}

function clearMessage() {
  formMessage.textContent = "";
  formMessage.classList.remove("is-error");
  formMessage.hidden = true;
}

setMode("login");

function isConfigured() {
  return !SUPABASE_URL.includes("YOUR-PROJECT")
    && !SUPABASE_ANON_KEY.includes("YOUR-SUPABASE");
}

function setBusy(isBusy) {
  submitButton.disabled = isBusy;
  submitLabel.textContent = isBusy
    ? "Veuillez patienter..."
    : mode === "signup" ? "Créer mon compte" : "Se connecter";
}

function showAccount(user) {
  authCard.hidden = true;
  accountCard.hidden = false;
  const accountTitle = document.querySelector("#account-title");
  const accountEmail = document.querySelector("#account-email");
  const accountCopy = document.querySelector("#account-copy");
  const fullName = user.user_metadata?.full_name;

  accountTitle.textContent = fullName ? `Bonjour ${fullName}` : "Vous êtes connecté";
  accountEmail.textContent = user.email ?? "";
  accountCopy.textContent = "Votre compte est prêt. Vous pouvez vous déconnecter à tout moment.";
}

function showAuth() {
  accountCard.hidden = true;
  authCard.hidden = false;
  passwordInput.value = "";
  clearMessage();
}

loginTab.addEventListener("click", () => setMode("login"));
signupTab.addEventListener("click", () => setMode("signup"));
passwordInput.addEventListener("input", updatePasswordStrength);

document.querySelector("#password-toggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const shouldShow = passwordInput.type === "password";
  passwordInput.type = shouldShow ? "text" : "password";
  button.textContent = shouldShow ? "Masquer" : "Afficher";
  button.setAttribute("aria-label", shouldShow ? "Masquer le mot de passe" : "Afficher le mot de passe");
  button.setAttribute("aria-pressed", String(shouldShow));
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();

  if (!isConfigured()) {
    showMessage("La connexion à la base de données n'est pas encore configurée. Ajoutez l'URL et la clé Supabase dans config.js.", true);
    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  setBusy(true);

  try {
    if (mode === "signup") {
      const fullName = fullNameInput.value.trim();
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: window.location.href,
        },
      });

      if (error) throw error;
      if (!data.session) {
        setMode("login");
        showMessage("Votre compte a été créé. Consultez votre boîte e-mail pour confirmer votre adresse avant de vous connecter.");
      }
      return;
    }

    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  } catch (error) {
    showMessage(error instanceof Error ? error.message : "Une erreur est survenue. Veuillez réessayer.", true);
  } finally {
    setBusy(false);
  }
});

document.querySelector("#signout-button").addEventListener("click", async () => {
  const { error } = await client.auth.signOut();
  if (error) {
    document.querySelector("#account-copy").textContent = "La déconnexion n'a pas abouti. Veuillez réessayer.";
    return;
  }
  await showAuth();
});

client.auth.onAuthStateChange((_event, session) => {
  window.setTimeout(() => {
    if (session?.user) {
      showAccount(session.user);
    } else {
      showAuth();
    }
  }, 0);
});
