const mediaBucket = "ofm-media";

export function applySiteLogo(supabase, scope, path) {
  scope.querySelectorAll("[data-site-logo-slot]").forEach((slot) => {
    slot.replaceChildren();
    slot.classList.toggle("has-logo", Boolean(path));
    if (slot.getAttribute("role") === "img") {
      slot.setAttribute("aria-label", path ? "Logo du site" : "Emplacement vide pour le logo du site");
    }
    if (!path) return;

    const image = document.createElement("img");
    image.src = supabase.storage.from(mediaBucket).getPublicUrl(path).data.publicUrl;
    image.alt = "";
    image.decoding = "async";
    image.addEventListener("error", () => {
      slot.classList.remove("has-logo");
      slot.replaceChildren();
    }, { once: true });
    slot.append(image);
  });
}

export async function loadSiteLogo(supabase, scope = document) {
  const { data, error } = await supabase
    .from("site_settings")
    .select("logo_path")
    .eq("id", true)
    .maybeSingle();
  if (error) return error;
  applySiteLogo(supabase, scope, data?.logo_path ?? "");
  return null;
}
