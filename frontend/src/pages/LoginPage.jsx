import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, LogIn } from "lucide-react";
import FormField, { PasswordInput } from "../components/FormField.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

export default function LoginPage() {
  const { login, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const update = (field) => (e) => {
    // Funkcinis atnaujinimas (f => ...): visada remiasi NAUJAUSIA būsena, ne ta,
    // kuri buvo paskutinio atvaizdavimo metu (kitaip greitai rašant galima prarasti reikšmes).
    const value = e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  function validate() {
    const e = {};
    if (!form.username.trim()) e.username = "Įveskite vartotojo vardą.";
    if (!form.password) e.password = "Įveskite slaptažodį.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function onSubmit(event) {
    event.preventDefault();
    setFormError("");
    if (!validate()) return;
    setSubmitting(true);
    try {
      const me = await login(form.username.trim(), form.password);
      toast.success(`Sveiki, ${me.username}!`, "Sėkmingai prisijungėte.");
      navigate(location.state?.from || "/", { replace: true });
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
          <span className="auth-card__icon"><LogIn size={26} aria-hidden="true" /></span>
          <h1>Prisijungti</h1>
          <p>Prisijunkite, kad galėtumėte rašyti apžvalgas.</p>
        </div>

        <form className="form" onSubmit={onSubmit} noValidate>
          {formError && (
            <div className="form-alert" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              {formError}
            </div>
          )}

          <FormField label="Vartotojo vardas" required error={errors.username}>
            {(id, aria) => (
              <input id={id} className="input" autoComplete="username" autoFocus
                value={form.username} onChange={update("username")} {...aria} />
            )}
          </FormField>

          <FormField label="Slaptažodis" required error={errors.password}>
            {(id, aria) => (
              <PasswordInput id={id} autoComplete="current-password"
                value={form.password} onChange={update("password")} {...aria} />
            )}
          </FormField>

          <button type="submit" className="btn btn--primary btn--lg" disabled={submitting} style={{ justifyContent: "center" }}>
            {submitting ? <span className="spinner" aria-hidden="true" /> : <LogIn size={18} aria-hidden="true" />}
            {submitting ? "Jungiamasi..." : "Prisijungti"}
          </button>
        </form>

        <p className="auth-card__footer">
          Neturite paskyros? <Link to="/registruotis">Registruotis</Link>
        </p>
      </div>
    </div>
  );
}
