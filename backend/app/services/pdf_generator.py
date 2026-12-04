# app/services/pdf_generator.py - Génération PDF via Chromium (pixel-perfect) ou WeasyPrint
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Optional, Dict, Any

import structlog

logger = structlog.get_logger()


class PDFGenerator:
    """Générateur PDF avec Chromium pour le rendu fidèle du HTML paginé.

    Chromium imprime exactement le DOM/CSS produit par l'éditeur (cartes
    Leaflet, transformations CSS, flexbox, polices embarquées). WeasyPrint ne
    sert plus que de repli si Chromium n'est pas disponible sur le serveur.
    """

    def __init__(self):
        # Polices par défaut pour les chiffrements
        self.font_faces = """
        @font-face {
            font-family: 'Morse';
            src: url('fonts/morse.woff2') format('woff2');
            font-weight: normal;
            font-style: normal;
        }
        @font-face {
            font-family: 'TemplarsCipherPlus';
            src: url('fonts/templier.woff2') format('woff2');
            font-weight: normal;
            font-style: normal;
        }
        @font-face {
            font-family: 'Maritime';
            src: url('fonts/maritime.woff2') format('woff2');
            font-weight: normal;
            font-style: normal;
        }
        """

    def _find_chromium(self) -> Optional[str]:
        """Localise le binaire Chromium/Chrome disponible sur le serveur."""
        candidates = [
            os.environ.get("CHROMIUM_BIN"),
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/snap/bin/chromium",
        ]
        for candidate in candidates:
            if candidate and os.path.isfile(candidate) and os.access(candidate, os.X_OK):
                return candidate
        return shutil.which("chromium") or shutil.which("chromium-browser") or shutil.which("google-chrome")

    def _generate_pdf_chromium(self, html_content: str, timeout: int = 240) -> bytes:
        """Imprime un HTML autonome (CSS @page inclus) avec Chromium headless.

        C'est le même moteur que le navigateur de l'utilisateur : les cartes,
        les tuiles suréchantillonnées et les transformations CSS sont rendues
        exactement comme dans l'aperçu, sans panneau d'impression.
        """
        binary = self._find_chromium()
        if not binary:
            raise RuntimeError("Chromium introuvable sur le serveur")

        with tempfile.TemporaryDirectory(prefix="sr-pdf-") as tmp_dir:
            tmp = Path(tmp_dir)
            html_path = tmp / "document.html"
            pdf_path = tmp / "document.pdf"
            html_path.write_text(html_content, encoding="utf-8")

            # Un HOME dédié évite que Chromium réutilise un profil ou écrive
            # dans le répertoire de l'utilisateur du service.
            env = os.environ.copy()
            env["HOME"] = tmp_dir
            env["XDG_CONFIG_HOME"] = str(tmp / ".config")
            env["XDG_CACHE_HOME"] = str(tmp / ".cache")

            command = [
                binary,
                "--headless=new",
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-gpu",
                "--disable-dev-shm-usage",
                "--disable-extensions",
                "--disable-background-networking",
                "--hide-scrollbars",
                "--mute-audio",
                "--no-first-run",
                "--no-default-browser-check",
                # Respecte `@page { size: ... }` et supprime en-têtes/pieds.
                "--no-pdf-header-footer",
                "--print-to-pdf-no-header",
                f"--print-to-pdf={pdf_path}",
                html_path.as_uri(),
            ]

            try:
                result = subprocess.run(
                    command,
                    capture_output=True,
                    text=True,
                    timeout=timeout,
                    env=env,
                    cwd=tmp_dir,
                )
            except subprocess.TimeoutExpired as exc:
                raise RuntimeError(
                    f"Chromium a dépassé le délai de {timeout}s pour compiler le PDF"
                ) from exc

            if result.returncode != 0:
                detail = (result.stderr or result.stdout or "").strip()
                raise RuntimeError(
                    f"Chromium a échoué (code {result.returncode}) : {detail[-1500:]}"
                )

            if not pdf_path.exists() or pdf_path.stat().st_size < 100:
                detail = (result.stderr or result.stdout or "").strip()
                raise RuntimeError(
                    f"Chromium n'a produit aucun PDF valide : {detail[-1500:]}"
                )

            pdf_bytes = pdf_path.read_bytes()

        if not pdf_bytes.startswith(b"%PDF"):
            raise RuntimeError("Chromium a produit un fichier qui n'est pas un PDF")

        logger.info("pdf_generated_chromium", size=len(pdf_bytes))
        return pdf_bytes

    def _generate_pdf_weasyprint(self, html_content: str) -> bytes:
        """Repli historique : WeasyPrint pour un HTML déjà paginé."""
        from weasyprint import HTML

        html_doc = HTML(string=html_content)
        return html_doc.write_pdf(presentational_hints=True)

    def generate_pdf(
        self,
        html_content: str,
        base_url: str = "",
        page_size: str = "A4",
        margins: Dict[str, str] = None,
        extra_css: str = ""
    ) -> bytes:
        """
        Génère un PDF depuis du HTML.

        Args:
            html_content: HTML complet avec <html>, <head>, <body>
            base_url: URL de base pour résoudre les assets relatifs
            page_size: Taille de page (A4, A5, Letter, etc.)
            margins: Dictionnaire {top, bottom, left, right} en mm
            extra_css: CSS additionnel à injecter
        """
        if margins is None:
            margins = {"top": "20mm", "bottom": "20mm", "left": "15mm", "right": "15mm"}

        # CSS pour @page
        page_css = f"""
        @page {{
            size: {page_size};
            margin-top: {margins['top']};
            margin-bottom: {margins['bottom']};
            margin-left: {margins['left']};
            margin-right: {margins['right']};
        }}
        """

        # CSS combiné
        combined_css = self.font_faces + page_css + extra_css

        try:
            from weasyprint import HTML, CSS

            # Créer le document HTML
            html_doc = HTML(string=html_content, base_url=base_url)

            # Générer le PDF
            pdf_bytes = html_doc.write_pdf(
                stylesheets=[CSS(string=combined_css)],
                presentational_hints=True
            )

            logger.info("pdf_generated", size=len(pdf_bytes))
            return pdf_bytes

        except Exception as e:
            logger.error("pdf_generation_failed", error=str(e))
            raise

    def generate_pdf_raw_with_renderer(self, html_content: str) -> tuple[bytes, str]:
        """Compile un HTML déjà paginé et indique le moteur réellement utilisé.

        Chromium est utilisé en priorité pour conserver le rendu exact de
        l'aperçu (cartes, tuiles, transformations). WeasyPrint reste un repli
        si le binaire n'est pas présent dans l'image.
        """
        try:
            return self._generate_pdf_chromium(html_content), "chromium"
        except Exception as exc:
            logger.warning(
                "chromium_pdf_failed_fallback_weasyprint",
                error=str(exc),
            )
            pdf_bytes = self._generate_pdf_weasyprint(html_content)
            logger.info("pdf_generated_weasyprint_fallback", size=len(pdf_bytes))
            return pdf_bytes, "weasyprint"

    def generate_pdf_raw(self, html_content: str) -> bytes:
        """Compile un HTML déjà paginé (CSS @page inclus), sans réécrire @page."""
        pdf_bytes, _renderer = self.generate_pdf_raw_with_renderer(html_content)
        return pdf_bytes

    def generate_pdf_to_file(
        self,
        html_content: str,
        output_path: str,
        **kwargs
    ) -> None:
        """Génère un PDF et l'écrit directement dans un fichier."""
        pdf_bytes = self.generate_pdf(html_content, **kwargs)
        with open(output_path, "wb") as f:
            f.write(pdf_bytes)
        logger.info("pdf_saved", path=output_path, size=len(pdf_bytes))


# Instance singleton
pdf_generator = PDFGenerator()


async def generate_pdf_from_html(html: str, output_path: str, options: Dict[str, Any] = None) -> bool:
    """
    Fonction utilitaire pour générer un PDF (compatible avec l'ancien code Electron).
    """
    try:
        opts = options or {}
        pdf_generator.generate_pdf_to_file(
            html_content=html,
            output_path=output_path,
            base_url=opts.get("base_url", ""),
            page_size=opts.get("page_size", "A4"),
            margins=opts.get("margins"),
            extra_css=opts.get("extra_css", "")
        )
        return True
    except Exception as e:
        logger.error("pdf_generation_failed", error=str(e), output_path=output_path)
        return False
