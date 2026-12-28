import Link from "next/link";
import { PageMotion } from "../page-motion";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default function AdminLoginPage() {
  return (
    <PageMotion>
      <main id="main-content" className="page-shell">
        <section className="surface stack login-surface" aria-labelledby="login-heading">
          <p className="muted">UKM · Inventaris</p>
          <h1 id="login-heading">Masuk Admin</h1>
          <p className="muted">Gunakan akun Ketua atau Bendahara yang telah dibuat operator.</p>
          <LoginForm />
          <Link href="/">Kembali ke form peminjaman</Link>
        </section>
      </main>
    </PageMotion>
  );
}
