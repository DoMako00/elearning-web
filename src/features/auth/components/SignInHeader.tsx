import { BookOpen, Check, ShieldCheck } from "lucide-react";
import type { PublicBrand } from "../api/publicBrandCatalogApi";

const steps = ["Brand", "Role", "Account"] as const;

export function SignInHeader({ brand, step }: { brand?: PublicBrand; step: typeof steps[number] }) {
  const current = steps.indexOf(step);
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
      <ol className="signin-steps" aria-label="Sign-in progress">
        {steps.map((label, index) => (
          <li key={label} aria-current={label === step ? "step" : undefined}>
            <span className="signin-steps__marker" aria-hidden="true">
              {index < current ? <Check size={12} /> : index + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>
      <span className="signin-portal__secure"><ShieldCheck size={18} aria-hidden="true" /> Secure sign in</span>
    </header>
  );
}
