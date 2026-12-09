document.addEventListener("DOMContentLoaded", () => {
    const body = document.body;
    const openButton = document.querySelector("[data-sidebar-open]");
    const closeButton = document.querySelector("[data-sidebar-close]");
    const themeToggle = document.querySelector("[data-theme-toggle]");
    const themeIcon = document.querySelector("[data-theme-icon]");
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    const themeKey = "fitcha_admin_theme";

    const syncThemeUi = (mode) => {
        if (themeIcon) {
            themeIcon.textContent = mode === "dark" ? "☀️" : "🌙";
        }
        if (themeMeta) {
            themeMeta.setAttribute("content", mode === "dark" ? "#0E1014" : "#F7F8FA");
        }
    };

    const initialTheme = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    syncThemeUi(initialTheme);

    themeToggle?.addEventListener("click", () => {
        const nextTheme = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", nextTheme);
        try {
            localStorage.setItem(themeKey, nextTheme);
        } catch {}
        syncThemeUi(nextTheme);
    });

    openButton?.addEventListener("click", () => {
        body.classList.add("sidebar-open");
    });

    closeButton?.addEventListener("click", () => {
        body.classList.remove("sidebar-open");
    });

    document.querySelectorAll("[data-avatar-img]").forEach((img) => {
        const showFallback = () => {
            const slot = img.closest(".avatar-slot");
            const fallback = slot?.querySelector("[data-avatar-fallback]");
            img.classList.add("is-hidden");
            fallback?.classList.remove("is-hidden");
        };

        img.addEventListener("error", showFallback);
        if (img.complete && img.naturalWidth === 0) {
            showFallback();
        }
    });

    document.querySelectorAll("[data-table-search]").forEach((input) => {
        const table = document.getElementById(input.dataset.tableSearch);
        if (!table) {
            return;
        }

        input.addEventListener("input", () => {
            const query = input.value.trim().toLocaleLowerCase("pt-BR");

            table.querySelectorAll("[data-search-row]").forEach((row) => {
                const value = (row.dataset.searchValue || "").toLocaleLowerCase("pt-BR");
                row.classList.toggle("is-filtered", query.length > 0 && !value.includes(query));
            });
        });
    });

    document.querySelectorAll("[data-machine-tracking-type]").forEach((select) => {
        const form = select.closest("form");
        const field = form?.querySelector("[data-machine-requires-weight]");
        const checkbox = field?.querySelector('input[type="checkbox"]');

        if (!checkbox) {
            return;
        }

        const syncRequiresWeight = () => {
            const recordsDuration = select.value === "duration";
            checkbox.disabled = recordsDuration;
            if (recordsDuration) {
                checkbox.checked = false;
            }
            field.classList.toggle("is-disabled", recordsDuration);
        };

        select.addEventListener("change", syncRequiresWeight);
        syncRequiresWeight();
    });

    document.querySelectorAll("[data-machine-photo-input]").forEach((input) => {
        input.addEventListener("change", () => {
            const files = Array.from(input.files || []);
            const box = input.closest(".machine-images-box");
            const previewContainer = box?.querySelector("[data-machine-new-previews]");
            const placeholder = box?.querySelector("[data-machine-photo-placeholder]");

            if (!previewContainer) {
                return;
            }

            previewContainer.innerHTML = "";
            if (files.length === 0) {
                previewContainer.classList.add("is-hidden");
                placeholder?.classList.remove("is-hidden");
                return;
            }

            placeholder?.classList.add("is-hidden");
            previewContainer.classList.remove("is-hidden");

            const title = document.createElement("span");
            title.className = "eyebrow";
            title.textContent = files.length === 1
                ? "Nova imagem selecionada"
                : `${files.length} novas imagens selecionadas`;
            previewContainer.appendChild(title);

            const grid = document.createElement("div");
            grid.className = "machine-images-gallery";
            previewContainer.appendChild(grid);

            files.forEach((file) => {
                const reader = new FileReader();
                reader.addEventListener("load", () => {
                    const card = document.createElement("div");
                    card.className = "machine-image-card";

                    const img = document.createElement("img");
                    img.className = "machine-photo-preview";
                    img.alt = file.name;
                    img.src = reader.result;

                    const footer = document.createElement("div");
                    footer.className = "machine-image-card-footer";

                    const badge = document.createElement("span");
                    badge.className = "badge badge-purple";
                    badge.textContent = "Nova";

                    footer.appendChild(badge);
                    card.appendChild(img);
                    card.appendChild(footer);
                    grid.appendChild(card);
                });
                reader.readAsDataURL(file);
            });
        });
    });

    const lightbox = document.getElementById("image-lightbox");
    const lightboxImg = lightbox?.querySelector("[data-lightbox-img]");
    const lightboxCaption = lightbox?.querySelector("[data-lightbox-caption]");

    const closeLightbox = () => {
        if (!lightbox || lightbox.hidden) {
            return;
        }
        lightbox.hidden = true;
        if (lightboxImg) {
            lightboxImg.src = "";
        }
    };

    document.addEventListener("click", (event) => {
        const trigger = event.target.closest("[data-lightbox-src]");
        if (trigger && lightbox && lightboxImg) {
            event.preventDefault();
            lightboxImg.src = trigger.dataset.lightboxSrc || "";
            lightboxImg.alt = trigger.dataset.lightboxTitle || "Imagem";
            if (lightboxCaption) {
                lightboxCaption.textContent = trigger.dataset.lightboxTitle || "Imagem";
            }
            lightbox.hidden = false;
            return;
        }

        if (event.target.closest("[data-lightbox-close]")) {
            closeLightbox();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeLightbox();
        }
    });
});
