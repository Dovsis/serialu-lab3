import { useState } from "react";
import { Film, Save } from "lucide-react";
import Modal from "../Modal.jsx";
import FormField from "../FormField.jsx";
import { api } from "../../api/client.js";
import { useToast } from "../../context/ToastContext.jsx";

/**
 * Epizodo kūrimo / redagavimo forma (tik admin).
 * Įvesties tipai: number, text, textarea, date, range (slankiklis).
 */
/**
 * Forma sukuriama IŠ NAUJO kiekvieną kartą atidarius langą: pradinės reikšmės
 * nustatomos vieną kartą (useState), todėl fone atsinaujinę duomenys
 * nebeištrina to, ką naudotojas jau įvedė.
 */
export default function EpisodeFormModal(props) {
  if (!props.open) return null;
  return <EpisodeForm {...props} />;
}

function EpisodeForm({ open, seriesId, episode, nextNumbers, onClose, onSaved }) {
  const editing = !!episode;
  const toast = useToast();
  const [form, setForm] = useState(() =>
    episode
      ? {
          season_number: episode.season_number, episode_number: episode.episode_number, title: episode.title,
          description: episode.description ?? "", air_date: episode.air_date ?? "", duration_minutes: episode.duration_minutes ?? 45,
        }
      : {
          season_number: nextNumbers?.season ?? 1, episode_number: nextNumbers?.episode ?? 1, title: "",
          description: "", air_date: "", duration_minutes: 45,
        }
  );
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const update = (field) => (e) => {
    // Funkcinis atnaujinimas (f => ...): visada remiasi NAUJAUSIA būsena, ne ta,
    // kuri buvo paskutinio atvaizdavimo metu (kitaip greitai rašant galima prarasti reikšmes).
    const value = e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  function validate() {
    const e = {};
    const s = Number(form.season_number), n = Number(form.episode_number);
    if (!Number.isInteger(s) || s < 1 || s > 100) e.season_number = "Nuo 1 iki 100.";
    if (!Number.isInteger(n) || n < 1 || n > 500) e.episode_number = "Nuo 1 iki 500.";
    if (!form.title?.trim()) e.title = "Įveskite pavadinimą.";
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const body = {
      season_number: Number(form.season_number),
      episode_number: Number(form.episode_number),
      title: form.title.trim(),
      description: form.description.trim() || null,
      air_date: form.air_date || null,
      duration_minutes: Number(form.duration_minutes),
    };
    const base = `/api/series/${seriesId}/episodes`;
    try {
      const saved = editing ? await api.put(`${base}/${episode.id}`, body) : await api.post(base, body);
      toast.success(editing ? "Epizodas atnaujintas" : "Epizodas pridėtas", saved.title);
      onSaved(saved);
    } catch (err) {
      // 409 - toks sezono/epizodo numeris jau yra: rodom prie numerio lauko
      if (err.status === 409) setErrors({ episode_number: err.message });
      else setErrors(err.fieldErrors || {});
      toast.error("Nepavyko išsaugoti", err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title={editing ? "Redaguoti epizodą" : "Naujas epizodas"} icon={Film} onClose={onClose}>
      <form className="form" onSubmit={onSubmit} noValidate>
        <div className="form-row">
          <FormField label="Sezonas" required error={errors.season_number}>
            {(id, aria) => <input id={id} type="number" className="input" min={1} max={100} value={form.season_number ?? ""} onChange={update("season_number")} {...aria} />}
          </FormField>
          <FormField label="Epizodo nr." required error={errors.episode_number}>
            {(id, aria) => <input id={id} type="number" className="input" min={1} max={500} value={form.episode_number ?? ""} onChange={update("episode_number")} {...aria} />}
          </FormField>
        </div>

        <FormField label="Pavadinimas" required error={errors.title}>
          {(id, aria) => <input id={id} className="input" maxLength={200} value={form.title ?? ""} onChange={update("title")} {...aria} />}
        </FormField>

        <FormField label="Aprašymas" error={errors.description}>
          {(id, aria) => <textarea id={id} className="textarea" rows={3} maxLength={5000} value={form.description ?? ""} onChange={update("description")} {...aria} />}
        </FormField>

        <div className="form-row">
          <FormField label="Premjeros data" error={errors.air_date}>
            {(id, aria) => <input id={id} type="date" className="input" min="1950-01-01" max="2100-12-31" value={form.air_date ?? ""} onChange={update("air_date")} {...aria} />}
          </FormField>
          <FormField label={`Trukmė: ${form.duration_minutes} min`} error={errors.duration_minutes}>
            {(id, aria) => (
              <input id={id} type="range" min={5} max={180} step={1} value={form.duration_minutes ?? 45}
                onChange={update("duration_minutes")} style={{ accentColor: "var(--color-primary)", marginTop: 10 }} {...aria} />
            )}
          </FormField>
        </div>

        <div className="modal__footer">
          <button type="button" className="btn btn--secondary" onClick={onClose}>Atšaukti</button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? <span className="spinner" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
            Išsaugoti
          </button>
        </div>
      </form>
    </Modal>
  );
}
