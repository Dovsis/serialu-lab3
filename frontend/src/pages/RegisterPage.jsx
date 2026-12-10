import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, UserPlus } from "lucide-react";
import FormField, { PasswordInput } from "../components/FormField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const { register, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", email: "", password: "", accept: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const update = (field) => (e) => {
    // Funkcinis atnaujinimas (f => ...): visada remiasi NAUJAUSIA būsena, ne ta,
    // kuri buvo paskutinio atvaizdavimo metu (kitaip greitai rašant galima prarasti reikšmes).
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  // Kliento pusės validacija - greitas atsakas; serveris vis tiek tikrina dar kartą
  function validate() {
    const e = {};
    const username = form.username.trim();
    if (username.length < 3) e.username = "Bent 3 simboliai.";
    else if (!/^[A-Za-z0-9_.-]+$/.test(username)) e.username = "Tik lotyniškos raidės, skaičiai ir _ . -";
    if (!EMAIL_RE.test(form.email.trim())) e.email = "Netinkamas el. pašto adresas.";
    if (form.password.length < 8) e.password = "Bent 8 simboliai.";
    else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))
      e.password = "Turi būti bent viena raidė ir skaičius.";
    if (!form.accept) e.accept = "Būtina sutikti su taisyklėmis.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function onSubmit(event) {
    event.preventDefault();
    setFormError("");
    if (!validate()) return;
    setSubmitting(true);
    try {
      const me = await register({ username: form.username.trim(), email: form.email.trim(), password: form.password });
      toast.success("Paskyra sukurta", `Sveiki prisijungę, ${me.username}!`);
      navigate("/", { replace: true });
    } catch (err) {
      setFormError(err.message);
      setErrors(err.fieldErrors || {});
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <div className="auth-card__header">
          <span className="auth-card__icon"><UserPlus size={26} aria-hidden="true" /></span>
          <h1>Registracija</h1>
          <p>Susikurkite paskyrą ir vertinkite epizodus.</p>
        </div>

        <form className="form" onSubmit={onSubmit} noValidate>
          {formError && (
            <div className="form-alert" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              {formError}
            </div>
          )}

          <FormField label="Vartotojo vardas" required hint="3–50 simbolių: raidės, skaičiai, _ . -" error={errors.username}>
            {(id, aria) => (
              <input id={id} className="input" autoComplete="username" autoFocus maxLength={50}
                value={form.username} onChange={update("username")} {...aria} />
            )}
          </FormField>

          <FormField label="El. paštas" required error={errors.email}>
            {(id, aria) => (
              <input id={id} type="email" className="input" autoComplete="email" placeholder="vardas@example.com"
                value={form.email} onChange={update("email")} {...aria} />
            )}
          </FormField>

          <FormField label="Slaptažodis" required hint="Bent 8 simboliai, raidė ir skaičius" error={errors.password}>
            {(id, aria) => (
              <PasswordInput id={id} autoComplete="new-password" maxLength={72}
                value={form.password} onChange={update("password")} {...aria} />
            )}
          </FormField>

          <div className={`field ${errors.accept ? "field--invalid" : ""}`}>
            <label className="checkbox">
              <input type="checkbox" checked={form.accept} onChange={update("accept")} />
              <span>Sutinku, kad mano apžvalgos ir vartotojo vardas būtų matomi kitiems naudotojams.</span>
            </label>
            {errors.accept && <span className="field__error" role="alert">{errors.accept}</span>}
          </div>

          <button type="submit" className="btn btn--primary btn--lg" disabled={submitting} style={{ justifyContent: "center" }}>
            {submitting ? <span className="spinner" aria-hidden="true" /> : <UserPlus size={18} aria-hidden="true" />}
            {submitting ? "Kuriama..." : "Sukurti paskyrą"}
          </button>
        </form>

        <p className="auth-card__footer">
          Jau turite paskyrą? <Link to="/prisijungti">Prisijungti</Link>
        </p>
      </div>
    </div>
  );
}
