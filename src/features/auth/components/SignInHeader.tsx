import { BookOpen, ShieldCheck } from "lucide-react";
import type { PublicBrand } from "../api/publicBrandCatalogApi";

export function SignInHeader({ brand }: { brand?: PublicBrand }) {
  return (
    <header className="signin-portal__topbar">
      <a className="signin-portal__wordmark" href="/auth/sign-in">
        <span className="signin-portal__brand-mark" aria-hidden="true">
          {brand?.logoUrl ? <img src={brand.logoUrl} alt="" /> : <BookOpen />}
        </span>
        <span>
          <strong>{brand?.name ?? "GreenLearn"}</strong>
          {!brand && <small>Learning workspace</small>}
        </span>
      </a>
      <span className="signin-portal__secure"><ShieldCheck size={18} aria-hidden="true" /> Secure sign in</span>
    </header>
  );
}
