import type { Dictionary } from "@/content/en";
import type { Locale } from "@/lib/paths";
import { Container, LocaleLink, Wordmark } from "@/components/ui";

export function Footer({ locale, t }: { locale: Locale; t: Dictionary }) {
  return (
    <footer className="border-t border-line bg-parchment-deep">
      <Container className="py-14">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <Wordmark className="block text-2xl text-heading" />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">{t.footer.blurb}</p>
          </div>
          {t.footer.columns.map((column) => (
            <div key={column.title}>
              <p className="text-sm font-semibold text-heading">{column.title}</p>
              <ul className="mt-3 space-y-2">
                {column.links.map((link) => (
                  <li key={link.href + link.label}>
                    <LocaleLink
                      locale={locale}
                      href={link.href}
                      className="text-sm text-muted hover:text-heading"
                    >
                      {link.label}
                    </LocaleLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-12 max-w-4xl text-xs leading-relaxed text-muted">{t.footer.disclaimer}</p>
        <p className="mt-6 text-xs text-bronze">© {t.footer.rights}</p>
      </Container>
    </footer>
  );
}
