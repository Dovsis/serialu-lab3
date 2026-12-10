import { useState } from "react";
import { Clapperboard, Save } from "lucide-react";
import Modal from "../Modal.jsx";
import FormField from "../FormField.jsx";
import { api } from "../../api/client.js";
import { useToast } from "../../context/ToastContext.jsx";
import { GENRES } from "../../constants.js";

const EMPTY = { title: "", description: "", genre: "", release_year: "", image_url: "" };
const CURRENT_YEAR = new Date().getFullYear();

/**
 * Serialo kūrimo / redagavimo forma (tik admin).
 * Įvesties tipai: text, textarea, select, number, url.
 */
/**
 * Forma sukuriama IŠ NAUJO kiekvieną kartą atidarius langą: pradinės reikšmės
 * nustatomos vieną kartą (useState), todėl fone atsinaujinę duomenys
 * nebeištrina to, ką naudotojas jau įvedė.
 */
export default function SeriesFormModal(props) {
  if (!props.open) return null;
  return <SeriesForm {...props} />;
}

function SeriesForm({ open, series, onClose, onSaved }) {
  const editing = !!series;
  const toast = useToast();
  const [form, setForm] = useState(() =>
    series
      ? {
          title: series.title, description: series.description ?? "", genre: series.genre ?? "",
          release_year: series.release_year ?? "", image_url: series.image_url ?? "",
        }
      : EMPTY
  );
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const update = (field) => (e) => {
    // Funkcinis atnaujinimas (f => ...): visada remiasi NAUJAUSIA būsena, ne ta,
    // kuri buvo paskutinio atvaizdavimo metu (kitaip greitai rašant galima prarasti reikšmes).
    const value = e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined })); // klaida dingsta pradėjus taisyti
  };
  const genres = form.genre && !GENRES.includes(form.genre) ? [form.genre, ...GENRES] : GENRES;

  function validate() {
    const e = {};
    if (!form.title.trim()) e.title = "Įveskite pavadinimą.";
    const y = Number(form.release_year);
    if (form.release_year !== "" && (!Number.isInteger(y) || y < 1900 || y > 2100)) e.release_year = "Metai nuo 1900 iki 2100.";
    if (form.image_url && !/^(https?:\/\/|\/)\S+$/.test(form.image_url.trim())) e.image_url = "Adresas turi prasidėti http(s):// arba /";
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    // PUT - pilnas pakeitimas, todėl siunčiami visi laukai (tušti -> null)
    const body = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      genre: form.genre || null,
      release_year: form.release_year === "" ? null : Number(form.release_year),
      image_url: form.image_url.trim() || null,
    };
    try {
      const saved = editing ? await api.put(`/api/series/${series.id}`, body) : await api.post("/api/series", body);
      toast.success(editing ? "Serialas atnaujintas" : "Serialas sukurtas", saved.title);
      onSaved(saved);
    } catch (err) {
      setErrors(err.fieldErrors || {});
      toast.error("Nepavyko išsaugoti", err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title={editing ? "Redaguoti serialą" : "Naujas serialas"} icon={Clapperboard} onClose={onClose}>
      <form className="form" onSubmit={onSubmit} noValidate>
        <FormField label="Pavadinimas" required error={errors.title}>
          {(id, aria) => <input id={id} className="input" maxLength={200} value={form.title} onChange={update("title")} {...aria} />}
        </FormField>

        <FormField label="Aprašymas" hint={`${form.description.length} / 5000`} error={errors.description}>
          {(id, aria) => <textarea id={id} className="textarea" maxLength={5000} rows={4} value={form.description} onChange={update("description")} {...aria} />}
        </FormField>

        <div className="form-row">
          <FormField label="Žanras" error={errors.genre}>
            {(id, aria) => (
              <select id={id} className="select" value={form.genre} onChange={update("genre")} {...aria}>
                <option value="">— Nepasirinkta —</option>
                {genres.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            )}
          </FormField>
          <FormField label="Išleidimo metai" error={errors.release_year}>
            {(id, aria) => (
              <input id={id} type="number" className="input" min={1900} max={2100} step={1} placeholder={String(CURRENT_YEAR)}
                value={form.release_year} onChange={update("release_year")} {...aria} />
            )}
          </FormField>
        </div>

        <FormField label="Paveikslėlio adresas" hint="Pvz. https://... arba /posters/dark.webp" error={errors.image_url}>
          {(id, aria) => <input id={id} type="url" className="input" maxLength={500} placeholder="https://" value={form.image_url} onChange={update("image_url")} {...aria} />}
        </FormField>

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
